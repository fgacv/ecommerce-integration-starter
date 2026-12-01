import {describe, it, expect, beforeAll, afterAll, beforeEach} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {PrismaSyncEventRepository} from '../../../src/repositories/prisma/index.js';

const testUrl = process.env['DATABASE_URL_TEST'];

describe.skipIf(!testUrl)('PrismaSyncEventRepository', () => {
  let client: PrismaClient;
  let repo: PrismaSyncEventRepository;

  beforeAll(async () => {
    client = new PrismaClient({datasourceUrl: testUrl!});
    repo = new PrismaSyncEventRepository();
  });

  afterAll(async () => {
    await client.$disconnect();
  });

  beforeEach(async () => {
    await client.syncEvent.deleteMany();
  });

  it('creates and finds a sync event', async () => {
    const event = await repo.create({
      entityType: 'product',
      entityId: 'prod-001',
      action: 'create',
      source: 'shopify',
      status: 'pending',
    });
    expect(event.id).toBeDefined();
    expect(event.entityType).toBe('product');

    const found = await repo.findById(event.id);
    expect(found?.id).toBe(event.id);
  });

  it('updates sync event status', async () => {
    const event = await repo.create({
      entityType: 'order',
      entityId: 'order-001',
      action: 'update',
      source: 'woocommerce',
      status: 'pending',
    });

    const updated = await repo.updateStatus(event.id, 'success');
    expect(updated.status).toBe('success');
    expect(updated.error).toBeUndefined();
  });

  it('updates sync event status with error', async () => {
    const event = await repo.create({
      entityType: 'inventory',
      entityId: 'inv-001',
      action: 'update',
      source: 'erp',
      status: 'processing',
    });

    const updated = await repo.updateStatus(event.id, 'failed', 'Connection timeout');
    expect(updated.status).toBe('failed');
    expect(updated.error).toBe('Connection timeout');
  });

  it('lists failed events', async () => {
    await repo.create({
      entityType: 'product',
      entityId: 'p1',
      action: 'create',
      source: 'shopify',
      status: 'failed',
    });
    await repo.create({
      entityType: 'product',
      entityId: 'p2',
      action: 'create',
      source: 'shopify',
      status: 'success',
    });

    const failed = await repo.listFailed();
    expect(failed).toHaveLength(1);
    expect(failed[0].status).toBe('failed');
  });
});
