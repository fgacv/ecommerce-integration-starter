import {describe, it, expect, vi, beforeEach} from 'vitest';
import Fastify, {type FastifyInstance, type FastifyRequest} from 'fastify';
import {createHmac} from 'crypto';
import type {WebhookEventRepository} from '../../../../src/domain/ports/repositories.js';
import type {WebhookEvent} from '../../../../src/domain/entities/webhook-event.js';
import webhookRoutes from '../../../../src/api/routes/webhooks.js';

// ---------------------------------------------------------------------------
// Module mock — override env so the routes see valid secrets in test
// ---------------------------------------------------------------------------
vi.mock('../../../../src/config/env.js', () => ({
  env: {
    PORT: 3000,
    NODE_ENV: 'test',
    LOG_LEVEL: 'error',
    DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
    REDIS_URL: 'redis://localhost:6379',
    ADMIN_TOKEN: 'test-admin-token-16chars',
    SHOPIFY_WEBHOOK_SECRET: 'shopify-test-secret',
    WC_WEBHOOK_SECRET: 'wc-test-secret',
  },
}));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const SHOPIFY_SECRET = 'shopify-test-secret';
const WC_SECRET = 'wc-test-secret';

function sign(body: string, secret: string): string {
  return createHmac('sha256', secret).update(Buffer.from(body)).digest('base64');
}

function makeWebhookEvent(overrides?: Partial<WebhookEvent>): WebhookEvent {
  return {
    id: 'evt-1',
    source: 'shopify',
    topic: 'orders/create',
    externalId: '42',
    payload: {},
    status: 'received',
    createdAt: new Date(),
    ...overrides,
  };
}

function buildMockRepo(overrides?: Partial<WebhookEventRepository>): WebhookEventRepository {
  return {
    findByExternalId: vi.fn().mockResolvedValue(null),
    create: vi.fn().mockResolvedValue(makeWebhookEvent()),
    updateStatus: vi.fn().mockResolvedValue(makeWebhookEvent()),
    ...overrides,
  };
}

/** Minimal Fastify server with raw-body parser and webhook routes. */
async function buildTestServer(repo: WebhookEventRepository): Promise<FastifyInstance> {
  const app = Fastify({logger: false});

  // Replicate the raw-body parser from server.ts
  app.addContentTypeParser(
    'application/json',
    {parseAs: 'buffer'},
    (req: FastifyRequest, body: Buffer, done: (err: Error | null, body?: unknown) => void) => {
      try {
        const json: unknown = JSON.parse(body.toString('utf8'));
        req.rawBody = body;
        done(null, json);
      } catch (err) {
        done(err as Error, undefined);
      }
    },
  );

  await app.register(webhookRoutes, {webhookEvents: repo});
  await app.ready();
  return app;
}

// ---------------------------------------------------------------------------
// Shopify webhook tests
// ---------------------------------------------------------------------------

describe('POST /webhooks/shopify', () => {
  let repo: WebhookEventRepository;
  let app: FastifyInstance;

  beforeEach(async () => {
    repo = buildMockRepo();
    app = await buildTestServer(repo);
  });

  it('returns 200 and persists event for valid signature + new externalId', async () => {
    const payload = JSON.stringify({id: 42, name: '#1001'});
    const sig = sign(payload, SHOPIFY_SECRET);

    const res = await app.inject({
      method: 'POST',
      url: '/webhooks/shopify',
      headers: {
        'content-type': 'application/json',
        'x-shopify-hmac-sha256': sig,
        'x-shopify-topic': 'orders/create',
      },
      body: payload,
    });

    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body)).toMatchObject({status: 'ok'});
    expect(repo.create).toHaveBeenCalledOnce();
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'shopify',
        topic: 'orders/create',
        externalId: '42',
        status: 'received',
      }),
    );
    await app.close();
  });

  it('returns 200 without re-persisting for a duplicate externalId', async () => {
    // findByExternalId returns an existing event → duplicate path
    vi.mocked(repo.findByExternalId).mockResolvedValue(makeWebhookEvent());

    const payload = JSON.stringify({id: 42});
    const sig = sign(payload, SHOPIFY_SECRET);

    const res = await app.inject({
      method: 'POST',
      url: '/webhooks/shopify',
      headers: {
        'content-type': 'application/json',
        'x-shopify-hmac-sha256': sig,
        'x-shopify-topic': 'orders/create',
      },
      body: payload,
    });

    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body)).toMatchObject({status: 'ok', duplicate: true});
    expect(repo.create).not.toHaveBeenCalled();
    await app.close();
  });

  it('returns 401 for an invalid signature', async () => {
    const payload = JSON.stringify({id: 1});

    const res = await app.inject({
      method: 'POST',
      url: '/webhooks/shopify',
      headers: {
        'content-type': 'application/json',
        'x-shopify-hmac-sha256': 'invalidsignature==',
        'x-shopify-topic': 'orders/create',
      },
      body: payload,
    });

    expect(res.statusCode).toBe(401);
    expect(repo.create).not.toHaveBeenCalled();
    await app.close();
  });

  it('returns 401 when no signature header is provided', async () => {
    const payload = JSON.stringify({id: 1});

    const res = await app.inject({
      method: 'POST',
      url: '/webhooks/shopify',
      headers: {'content-type': 'application/json'},
      body: payload,
    });

    expect(res.statusCode).toBe(401);
    await app.close();
  });
});

// ---------------------------------------------------------------------------
// WooCommerce webhook tests
// ---------------------------------------------------------------------------

describe('POST /webhooks/woocommerce', () => {
  let repo: WebhookEventRepository;
  let app: FastifyInstance;

  beforeEach(async () => {
    repo = buildMockRepo();
    app = await buildTestServer(repo);
  });

  it('returns 200 and persists event for valid signature + new externalId', async () => {
    const payload = JSON.stringify({id: 7, status: 'processing'});
    const sig = sign(payload, WC_SECRET);

    const res = await app.inject({
      method: 'POST',
      url: '/webhooks/woocommerce',
      headers: {
        'content-type': 'application/json',
        'x-wc-webhook-signature': sig,
        'x-wc-webhook-topic': 'order.created',
      },
      body: payload,
    });

    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body)).toMatchObject({status: 'ok'});
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'woocommerce',
        topic: 'order.created',
        externalId: '7',
        status: 'received',
      }),
    );
    await app.close();
  });

  it('returns 200 without re-persisting for a duplicate externalId', async () => {
    vi.mocked(repo.findByExternalId).mockResolvedValue(
      makeWebhookEvent({source: 'woocommerce', externalId: '7'}),
    );

    const payload = JSON.stringify({id: 7});
    const sig = sign(payload, WC_SECRET);

    const res = await app.inject({
      method: 'POST',
      url: '/webhooks/woocommerce',
      headers: {
        'content-type': 'application/json',
        'x-wc-webhook-signature': sig,
        'x-wc-webhook-topic': 'order.created',
      },
      body: payload,
    });

    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body)).toMatchObject({status: 'ok', duplicate: true});
    expect(repo.create).not.toHaveBeenCalled();
    await app.close();
  });

  it('returns 401 for an invalid signature', async () => {
    const payload = JSON.stringify({id: 5});

    const res = await app.inject({
      method: 'POST',
      url: '/webhooks/woocommerce',
      headers: {
        'content-type': 'application/json',
        'x-wc-webhook-signature': 'wrongsig==',
        'x-wc-webhook-topic': 'order.created',
      },
      body: payload,
    });

    expect(res.statusCode).toBe(401);
    expect(repo.create).not.toHaveBeenCalled();
    await app.close();
  });

  it('returns 401 when signature header is absent', async () => {
    const payload = JSON.stringify({id: 5});

    const res = await app.inject({
      method: 'POST',
      url: '/webhooks/woocommerce',
      headers: {'content-type': 'application/json'},
      body: payload,
    });

    expect(res.statusCode).toBe(401);
    await app.close();
  });
});

// ---------------------------------------------------------------------------
// Missing rawBody test (content-type parser NOT attached)
// ---------------------------------------------------------------------------

describe('handleWebhook — missing rawBody', () => {
  it('returns 401 when rawBody is not set on the request', async () => {
    const repo = buildMockRepo();

    // Server WITHOUT the raw-body parser → rawBody is never set
    const app = Fastify({logger: false});
    await app.register(webhookRoutes, {webhookEvents: repo});
    await app.ready();

    const payload = JSON.stringify({id: 1});
    const sig = sign(payload, SHOPIFY_SECRET);

    const res = await app.inject({
      method: 'POST',
      url: '/webhooks/shopify',
      headers: {
        'content-type': 'application/json',
        'x-shopify-hmac-sha256': sig,
        'x-shopify-topic': 'orders/create',
      },
      body: payload,
    });

    expect(res.statusCode).toBe(401);
    await app.close();
  });
});
