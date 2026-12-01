import {describe, it, expect, vi, beforeEach} from 'vitest';
import Fastify, {type FastifyInstance} from 'fastify';
import type {SyncEventRepository} from '../../../../src/domain/ports/repositories.js';
import type {SyncEvent} from '../../../../src/domain/entities/sync-event.js';
import syncRoutes from '../../../../src/api/routes/sync.js';

// ---------------------------------------------------------------------------
// Module mocks
// ---------------------------------------------------------------------------

// Use vi.hoisted so the variable is available inside the vi.mock factory
// (vi.mock calls are hoisted before variable declarations)
const {mockQueueAdd} = vi.hoisted(() => ({
  mockQueueAdd: vi.fn().mockResolvedValue({id: 'job-abc-123'}),
}));

// Mock env so routes see a stable ADMIN_TOKEN
vi.mock('../../../../src/config/env.js', () => ({
  env: {
    PORT: 3000,
    NODE_ENV: 'test',
    LOG_LEVEL: 'error',
    DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
    REDIS_URL: 'redis://localhost:6379',
    ADMIN_TOKEN: 'test-admin-token-16chars',
  },
}));

// Mock BullMQ queues so tests never touch Redis
vi.mock('../../../../src/workers/queues.js', () => ({
  syncProductsQueue: {add: mockQueueAdd},
  syncOrdersQueue: {add: mockQueueAdd},
  syncInventoryQueue: {add: mockQueueAdd},
  replayFailedQueue: {add: mockQueueAdd},
  connection: {},
}));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const VALID_TOKEN = 'test-admin-token-16chars';
const AUTH_HEADER = `Bearer ${VALID_TOKEN}`;

function makeSyncEvent(overrides: Partial<SyncEvent> = {}): SyncEvent {
  return {
    id: 'evt-sync-1',
    entityType: 'product',
    entityId: 'all',
    action: 'update',
    source: 'api',
    status: 'processing',
    createdAt: new Date(),
    ...overrides,
  };
}

function makeMockSyncEvents(overrides?: Partial<SyncEventRepository>): SyncEventRepository {
  return {
    create: vi.fn().mockResolvedValue(makeSyncEvent()),
    findById: vi.fn().mockResolvedValue(null),
    updateStatus: vi.fn().mockResolvedValue(makeSyncEvent()),
    listFailed: vi.fn().mockResolvedValue([]),
    list: vi.fn().mockResolvedValue([makeSyncEvent()]),
    ...overrides,
  };
}

async function buildTestServer(syncEvents: SyncEventRepository): Promise<FastifyInstance> {
  const app = Fastify({logger: false});
  await app.register(syncRoutes, {syncEvents});
  return app;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('Sync routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockQueueAdd.mockResolvedValue({id: 'job-abc-123'});
  });

  describe('POST /sync/products', () => {
    it('returns 401 without Authorization header', async () => {
      const syncEvents = makeMockSyncEvents();
      const app = await buildTestServer(syncEvents);

      const res = await app.inject({
        method: 'POST',
        url: '/sync/products',
        headers: {'content-type': 'application/json'},
        payload: {},
      });

      expect(res.statusCode).toBe(401);
      const body = res.json<{error: string}>();
      expect(body.error).toBe('Unauthorized');
    });

    it('returns 401 with invalid token', async () => {
      const syncEvents = makeMockSyncEvents();
      const app = await buildTestServer(syncEvents);

      const res = await app.inject({
        method: 'POST',
        url: '/sync/products',
        headers: {
          'content-type': 'application/json',
          authorization: 'Bearer wrong-token',
        },
        payload: {},
      });

      expect(res.statusCode).toBe(401);
    });

    it('returns 202 with jobId and syncEventId when authorized', async () => {
      const syncEvents = makeMockSyncEvents();
      const app = await buildTestServer(syncEvents);

      const res = await app.inject({
        method: 'POST',
        url: '/sync/products',
        headers: {
          'content-type': 'application/json',
          authorization: AUTH_HEADER,
        },
        payload: {source: 'erp'},
      });

      expect(res.statusCode).toBe(202);
      const body = res.json<{jobId: string; syncEventId: string}>();
      expect(body.jobId).toBe('job-abc-123');
      expect(body.syncEventId).toBe('evt-sync-1');
      expect(syncEvents.create).toHaveBeenCalledOnce();
      expect(mockQueueAdd).toHaveBeenCalledOnce();
    });
  });

  describe('POST /sync/orders', () => {
    it('returns 401 without Authorization header', async () => {
      const syncEvents = makeMockSyncEvents();
      const app = await buildTestServer(syncEvents);

      const res = await app.inject({
        method: 'POST',
        url: '/sync/orders',
        headers: {'content-type': 'application/json'},
        payload: {},
      });

      expect(res.statusCode).toBe(401);
    });

    it('returns 202 with valid auth', async () => {
      const syncEvents = makeMockSyncEvents();
      const app = await buildTestServer(syncEvents);

      const res = await app.inject({
        method: 'POST',
        url: '/sync/orders',
        headers: {
          'content-type': 'application/json',
          authorization: AUTH_HEADER,
        },
        payload: {},
      });

      expect(res.statusCode).toBe(202);
      const body = res.json<{jobId: string; syncEventId: string}>();
      expect(body.jobId).toBeDefined();
      expect(body.syncEventId).toBeDefined();
    });
  });

  describe('POST /sync/inventory', () => {
    it('returns 401 without Authorization header', async () => {
      const syncEvents = makeMockSyncEvents();
      const app = await buildTestServer(syncEvents);

      const res = await app.inject({
        method: 'POST',
        url: '/sync/inventory',
        headers: {'content-type': 'application/json'},
        payload: {},
      });

      expect(res.statusCode).toBe(401);
    });

    it('returns 202 with valid auth', async () => {
      const syncEvents = makeMockSyncEvents();
      const app = await buildTestServer(syncEvents);

      const res = await app.inject({
        method: 'POST',
        url: '/sync/inventory',
        headers: {
          'content-type': 'application/json',
          authorization: AUTH_HEADER,
        },
        payload: {source: 'erp'},
      });

      expect(res.statusCode).toBe(202);
    });
  });

  describe('GET /sync/events', () => {
    it('returns 401 without Authorization header', async () => {
      const syncEvents = makeMockSyncEvents();
      const app = await buildTestServer(syncEvents);

      const res = await app.inject({
        method: 'GET',
        url: '/sync/events',
      });

      expect(res.statusCode).toBe(401);
    });

    it('returns 200 with event list when authorized', async () => {
      const event1 = makeSyncEvent({id: 'evt-1', entityType: 'product'});
      const event2 = makeSyncEvent({id: 'evt-2', entityType: 'order'});
      const syncEvents = makeMockSyncEvents({
        list: vi.fn().mockResolvedValue([event1, event2]),
      });
      const app = await buildTestServer(syncEvents);

      const res = await app.inject({
        method: 'GET',
        url: '/sync/events',
        headers: {authorization: AUTH_HEADER},
      });

      expect(res.statusCode).toBe(200);
      const body = res.json<{data: SyncEvent[]; total: number; page: number; limit: number}>();
      expect(body.total).toBe(2);
      expect(body.data).toHaveLength(2);
      expect(body.page).toBe(1);
      expect(body.limit).toBe(20);
    });

    it('passes status filter to repository list()', async () => {
      const syncEvents = makeMockSyncEvents({
        list: vi.fn().mockResolvedValue([]),
      });
      const app = await buildTestServer(syncEvents);

      await app.inject({
        method: 'GET',
        url: '/sync/events?status=failed',
        headers: {authorization: AUTH_HEADER},
      });

      expect(syncEvents.list).toHaveBeenCalledWith({status: 'failed'});
    });

    it('applies pagination via page and limit query params', async () => {
      const events = Array.from({length: 5}, (_, i) =>
        makeSyncEvent({id: `evt-${i + 1}`}),
      );
      const syncEvents = makeMockSyncEvents({
        list: vi.fn().mockResolvedValue(events),
      });
      const app = await buildTestServer(syncEvents);

      const res = await app.inject({
        method: 'GET',
        url: '/sync/events?page=2&limit=2',
        headers: {authorization: AUTH_HEADER},
      });

      expect(res.statusCode).toBe(200);
      const body = res.json<{data: SyncEvent[]; total: number; page: number; limit: number}>();
      expect(body.total).toBe(5);
      expect(body.data).toHaveLength(2);
      expect(body.page).toBe(2);
      expect(body.limit).toBe(2);
    });
  });
});
