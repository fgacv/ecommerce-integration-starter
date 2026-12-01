import {describe, it, expect, vi, beforeEach} from 'vitest';
import type {SyncEventRepository} from '../../../../src/domain/ports/repositories.js';
import type {SyncEvent} from '../../../../src/domain/entities/sync-event.js';

type ProcessorFn = (job: {data: unknown}) => Promise<void>;

// Capture the processor callback passed to Worker
let capturedProcessor: ProcessorFn | null = null;

vi.mock('bullmq', () => ({
  Queue: vi.fn().mockImplementation((name: string) => ({name, add: vi.fn()})),
  Worker: vi.fn().mockImplementation((_name: string, processor: ProcessorFn) => {
    capturedProcessor = processor;
    return {name: _name, close: vi.fn()};
  }),
}));

function makeSyncEvent(overrides: Partial<SyncEvent> = {}): SyncEvent {
  return {
    id: 'evt-1',
    entityType: 'product',
    entityId: 'ext-123',
    action: 'update',
    source: 'shopify',
    status: 'processing',
    createdAt: new Date(),
    ...overrides,
  };
}

function makeMockSyncEvents(event?: Partial<SyncEvent>): SyncEventRepository {
  return {
    create: vi.fn().mockResolvedValue(makeSyncEvent(event)),
    findById: vi.fn(),
    updateStatus: vi.fn().mockResolvedValue(makeSyncEvent(event)),
    listFailed: vi.fn().mockResolvedValue([]),
    list: vi.fn(),
  };
}

describe('createSyncProductsWorker processor', () => {
  beforeEach(() => {
    capturedProcessor = null;
    vi.resetModules();
  });

  it('creates a SyncEvent and marks it success on happy path', async () => {
    const syncEvents = makeMockSyncEvents();
    const {createSyncProductsWorker} = await import(
      '../../../../src/workers/processors/sync-products.js'
    );
    createSyncProductsWorker(syncEvents);

    expect(capturedProcessor).not.toBeNull();
    const job = {data: {externalId: 'ext-123', source: 'shopify', entityType: 'product'}};
    await capturedProcessor!(job);

    expect(syncEvents.create).toHaveBeenCalledWith(
      expect.objectContaining({
        entityType: 'product',
        entityId: 'ext-123',
        source: 'shopify',
        status: 'processing',
      }),
    );
    expect(syncEvents.updateStatus).toHaveBeenCalledWith('evt-1', 'success');
  });

  it('marks event as failed and re-throws when updateStatus(success) throws', async () => {
    const syncEvents = makeMockSyncEvents();
    // Make updateStatus succeed for 'failed' but fail for 'success'
    vi.mocked(syncEvents.updateStatus).mockImplementationOnce(async () => {
      throw new Error('DB error');
    });

    const {createSyncProductsWorker} = await import(
      '../../../../src/workers/processors/sync-products.js'
    );
    createSyncProductsWorker(syncEvents);

    const job = {data: {externalId: 'ext-123', source: 'shopify', entityType: 'product'}};
    await expect(capturedProcessor!(job)).rejects.toThrow('DB error');

    expect(syncEvents.updateStatus).toHaveBeenCalledWith('evt-1', 'failed', 'DB error');
  });
});
