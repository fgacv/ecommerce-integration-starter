import {describe, it, expect, vi, beforeEach} from 'vitest';

// Mock BullMQ Queue constructor before importing queues
vi.mock('bullmq', () => ({
  Queue: vi.fn().mockImplementation((name: string) => ({
    name,
    add: vi.fn().mockResolvedValue({id: 'job-1'}),
    close: vi.fn().mockResolvedValue(undefined),
  })),
  Worker: vi.fn().mockImplementation((name: string) => ({
    name,
    close: vi.fn().mockResolvedValue(undefined),
  })),
}));

describe('queues', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('creates sync-products queue with correct name', async () => {
    const {syncProductsQueue} = await import('../../../src/workers/queues.js');
    expect(syncProductsQueue.name).toBe('sync-products');
  });

  it('creates sync-orders queue with correct name', async () => {
    const {syncOrdersQueue} = await import('../../../src/workers/queues.js');
    expect(syncOrdersQueue.name).toBe('sync-orders');
  });

  it('creates sync-inventory queue with correct name', async () => {
    const {syncInventoryQueue} = await import('../../../src/workers/queues.js');
    expect(syncInventoryQueue.name).toBe('sync-inventory');
  });

  it('creates replay-failed queue with correct name', async () => {
    const {replayFailedQueue} = await import('../../../src/workers/queues.js');
    expect(replayFailedQueue.name).toBe('replay-failed');
  });

  it('connection uses parsed REDIS_URL host and port', async () => {
    const {connection} = await import('../../../src/workers/queues.js');
    expect(connection.host).toBe('localhost');
    expect(connection.port).toBe(6379);
  });
});
