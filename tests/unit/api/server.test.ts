import {describe, it, expect, vi} from 'vitest';

// Mock env before importing buildServer
vi.mock('../../../src/config/env.js', () => ({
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
vi.mock('../../../src/workers/queues.js', () => ({
  productSyncQueue: {add: vi.fn().mockResolvedValue({id: 'job-1'})},
  orderSyncQueue: {add: vi.fn().mockResolvedValue({id: 'job-2'})},
  inventorySyncQueue: {add: vi.fn().mockResolvedValue({id: 'job-3'})},
  webhookQueue: {add: vi.fn().mockResolvedValue({id: 'job-4'})},
}));

// Mock Prisma so tests never touch PostgreSQL
vi.mock('../../../src/config/container.js', () => ({
  buildContainer: () => ({
    webhookEvents: {
      save: vi.fn(),
      findById: vi.fn(),
      findByExternalId: vi.fn(),
      findPending: vi.fn().mockResolvedValue([]),
    },
    syncEvents: {
      save: vi.fn(),
      findById: vi.fn(),
      findPending: vi.fn().mockResolvedValue([]),
      findByExternalId: vi.fn(),
      list: vi.fn().mockResolvedValue([]),
    },
  }),
}));

import {buildServer} from '../../../src/api/server.js';

describe('buildServer', () => {
  it('builds and starts without error', async () => {
    const app = await buildServer();
    await app.ready();
    expect(app).toBeDefined();
    await app.close();
  });

  it('has rate-limit plugin registered', async () => {
    const app = await buildServer();
    await app.ready();
    // @fastify/rate-limit decorates the instance with rateLimit
    // If the plugin is registered, app.rateLimit will be a function
    expect(typeof (app as unknown as {rateLimit: unknown}).rateLimit).toBe('function');
    await app.close();
  });

  it('responds to GET /health', async () => {
    const app = await buildServer();
    await app.ready();
    const res = await app.inject({method: 'GET', url: '/health'});
    expect(res.statusCode).toBe(200);
    await app.close();
  });

  it('does not rate-limit requests in test environment', async () => {
    const app = await buildServer();
    await app.ready();
    // Fire 10 requests; in test env all should succeed (not hit 429)
    const results = await Promise.all(
      Array.from({length: 10}, () =>
        app.inject({method: 'GET', url: '/health'}),
      ),
    );
    for (const res of results) {
      expect(res.statusCode).not.toBe(429);
    }
    await app.close();
  });
});
