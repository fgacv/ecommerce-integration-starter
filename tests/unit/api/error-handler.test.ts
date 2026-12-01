import {describe, it, expect} from 'vitest';
import Fastify from 'fastify';
import {
  NotFoundError,
  ConflictError,
  ValidationError,
  UnauthorizedError,
} from '../../../src/domain/errors/domain-errors.js';
import {registerErrorHandler} from '../../../src/api/middleware/error-handler.js';

function buildTestServer() {
  const app = Fastify({logger: false});
  registerErrorHandler(app);
  return app;
}

describe('Error handler', () => {
  it('maps NotFoundError to 404', async () => {
    const app = buildTestServer();
    app.get('/test', async () => {
      throw new NotFoundError('order', '123');
    });
    await app.ready();
    const res = await app.inject({method: 'GET', url: '/test'});
    expect(res.statusCode).toBe(404);
    expect(JSON.parse(res.body).code).toBe('NOT_FOUND');
    await app.close();
  });

  it('maps ConflictError to 409', async () => {
    const app = buildTestServer();
    app.get('/test', async () => {
      throw new ConflictError('Product', 'SKU already exists');
    });
    await app.ready();
    const res = await app.inject({method: 'GET', url: '/test'});
    expect(res.statusCode).toBe(409);
    await app.close();
  });

  it('maps ValidationError to 422', async () => {
    const app = buildTestServer();
    app.get('/test', async () => {
      throw new ValidationError('invalid SKU', {});
    });
    await app.ready();
    const res = await app.inject({method: 'GET', url: '/test'});
    expect(res.statusCode).toBe(422);
    await app.close();
  });

  it('maps UnauthorizedError to 401', async () => {
    const app = buildTestServer();
    app.get('/test', async () => {
      throw new UnauthorizedError('missing token');
    });
    await app.ready();
    const res = await app.inject({method: 'GET', url: '/test'});
    expect(res.statusCode).toBe(401);
    await app.close();
  });

  it('returns 500 for unhandled errors', async () => {
    const app = buildTestServer();
    app.get('/test', async () => {
      throw new Error('unexpected');
    });
    await app.ready();
    const res = await app.inject({method: 'GET', url: '/test'});
    expect(res.statusCode).toBe(500);
    await app.close();
  });
});
