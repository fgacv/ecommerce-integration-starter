import {describe, it, expect, vi, beforeEach} from 'vitest';
import type {Container} from '../../../src/config/container.js';

const mockClose = vi.fn().mockResolvedValue(undefined);

vi.mock('bullmq', () => ({
  Queue: vi.fn().mockImplementation((name: string) => ({
    name,
    add: vi.fn().mockResolvedValue({id: 'job-1'}),
    close: mockClose,
  })),
  Worker: vi.fn().mockImplementation((name: string) => ({
    name,
    close: mockClose,
  })),
}));

function makeMockContainer(): Container {
  return {
    syncEvents: {
      create: vi.fn(),
      findById: vi.fn(),
      updateStatus: vi.fn(),
      listFailed: vi.fn().mockResolvedValue([]),
      list: vi.fn(),
    },
    products: {
      upsert: vi.fn(),
      findById: vi.fn(),
      findByExternalId: vi.fn(),
      findBySku: vi.fn(),
      list: vi.fn(),
    },
    orders: {
      upsert: vi.fn(),
      findById: vi.fn(),
      findByExternalId: vi.fn(),
      list: vi.fn(),
    },
    inventory: {
      upsert: vi.fn(),
      findByVariantId: vi.fn(),
      findBySku: vi.fn(),
      list: vi.fn(),
    },
    webhookEvents: {
      create: vi.fn(),
      findByExternalId: vi.fn(),
      updateStatus: vi.fn(),
    },
  };
}

describe('createScheduler', () => {
  beforeEach(() => {
    vi.resetModules();
    mockClose.mockClear();
  });

  it('start() creates 4 workers', async () => {
    const {createScheduler} = await import('../../../src/workers/scheduler.js');
    const {Worker} = await import('bullmq');
    const scheduler = createScheduler(makeMockContainer());

    await scheduler.start();

    // 4 workers: sync-products, sync-orders, sync-inventory, replay-failed
    expect(vi.mocked(Worker)).toHaveBeenCalledTimes(4);
  });

  it('stop() calls close() on all workers', async () => {
    const {createScheduler} = await import('../../../src/workers/scheduler.js');
    const scheduler = createScheduler(makeMockContainer());

    await scheduler.start();
    await scheduler.stop();

    expect(mockClose).toHaveBeenCalledTimes(4);
  });

  it('stop() resets workers so a second stop is a no-op', async () => {
    const {createScheduler} = await import('../../../src/workers/scheduler.js');
    const scheduler = createScheduler(makeMockContainer());

    await scheduler.start();
    await scheduler.stop();
    mockClose.mockClear();

    await scheduler.stop();
    expect(mockClose).not.toHaveBeenCalled();
  });
});
