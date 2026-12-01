import {describe, it, expect, beforeAll, afterAll} from 'vitest';
import {buildServer} from '../../../src/api/server.js';
import type {FastifyInstance} from 'fastify';

// Skip when DATABASE_URL is not a real DB (CI without DB)
const hasDb = !!process.env['DATABASE_URL'];

describe.skipIf(!hasDb)('Health endpoints', () => {
  let server: FastifyInstance;

  beforeAll(async () => {
    server = await buildServer();
    await server.ready();
  });

  afterAll(async () => {
    await server.close();
  });

  it('GET /health returns 200 with status ok', async () => {
    const res = await server.inject({method: 'GET', url: '/health'});
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body)).toEqual({status: 'ok'});
  });

  it('GET /health sets X-Correlation-Id header', async () => {
    const res = await server.inject({method: 'GET', url: '/health'});
    expect(res.headers['x-correlation-id']).toBeDefined();
  });

  it('GET /docs/json returns 200', async () => {
    const res = await server.inject({method: 'GET', url: '/docs/json'});
    expect(res.statusCode).toBe(200);
  });
});
