import {describe, it, expect, beforeAll, afterAll, beforeEach} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {PrismaWebhookEventRepository} from '../../../src/repositories/prisma/index.js';

const testUrl = process.env['DATABASE_URL_TEST'];

describe.skipIf(!testUrl)('PrismaWebhookEventRepository', () => {
  let client: PrismaClient;
  let repo: PrismaWebhookEventRepository;

  beforeAll(async () => {
    client = new PrismaClient({datasourceUrl: testUrl!});
    repo = new PrismaWebhookEventRepository();
  });

  afterAll(async () => {
    await client.$disconnect();
  });

  beforeEach(async () => {
    await client.webhookEvent.deleteMany();
  });

  it('creates and finds a webhook event by externalId+source', async () => {
    const event = await repo.create({
      source: 'shopify',
      topic: 'orders/create',
      externalId: 'webhook-001',
      payload: {orderId: '123'},
      status: 'received',
    });
    expect(event.id).toBeDefined();

    const found = await repo.findByExternalId('webhook-001', 'shopify');
    expect(found?.id).toBe(event.id);
  });

  it('returns null for missing externalId', async () => {
    const result = await repo.findByExternalId('nonexistent', 'shopify');
    expect(result).toBeNull();
  });

  it('enforces idempotency via unique externalId+source', async () => {
    await repo.create({
      source: 'shopify',
      topic: 'products/update',
      externalId: 'idempotent-001',
      payload: {version: 1},
      status: 'received',
    });

    // Attempting to create a second event with the same externalId+source should throw
    await expect(
      repo.create({
        source: 'shopify',
        topic: 'products/update',
        externalId: 'idempotent-001',
        payload: {version: 2},
        status: 'received',
      }),
    ).rejects.toThrow();
  });

  it('updates webhook event status to processed', async () => {
    const event = await repo.create({
      source: 'woocommerce',
      topic: 'order.created',
      externalId: 'wc-webhook-001',
      payload: {id: 42},
      status: 'received',
    });

    const processedAt = new Date();
    const updated = await repo.updateStatus(event.id, 'processed', processedAt);
    expect(updated.status).toBe('processed');
    expect(updated.processedAt).toEqual(processedAt);
  });
});
