import {describe, it, expect, beforeAll, afterAll, beforeEach} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {PrismaProductRepository} from '../../../src/repositories/prisma/index.js';

const testUrl = process.env['DATABASE_URL_TEST'];

describe.skipIf(!testUrl)('PrismaProductRepository', () => {
  let client: PrismaClient;
  let repo: PrismaProductRepository;

  beforeAll(async () => {
    client = new PrismaClient({datasourceUrl: testUrl!});
    repo = new PrismaProductRepository();
  });

  afterAll(async () => {
    await client.$disconnect();
  });

  beforeEach(async () => {
    await client.inventory.deleteMany();
    await client.productVariant.deleteMany();
    await client.product.deleteMany();
  });

  it('upserts and finds a product by SKU', async () => {
    const product = await repo.upsert({
      sku: 'TEST-SKU-001',
      title: 'Test Product',
      status: 'active',
      variants: [],
      tags: [],
    });
    expect(product.id).toBeDefined();
    expect(product.sku).toBe('TEST-SKU-001');

    const found = await repo.findBySku('TEST-SKU-001');
    expect(found?.id).toBe(product.id);
  });

  it('returns null for missing SKU', async () => {
    const result = await repo.findBySku('NONEXISTENT');
    expect(result).toBeNull();
  });

  it('enforces SKU uniqueness via upsert (updates on duplicate)', async () => {
    await repo.upsert({sku: 'UNIQUE-SKU', title: 'A', status: 'active', variants: [], tags: []});
    // Second upsert same SKU should update, not throw
    const updated = await repo.upsert({
      sku: 'UNIQUE-SKU',
      title: 'B',
      status: 'active',
      variants: [],
      tags: [],
    });
    expect(updated.title).toBe('B');
  });

  it('lists products filtered by source', async () => {
    await repo.upsert({
      sku: 'SRC-001',
      title: 'Shopify Product',
      status: 'active',
      source: 'shopify',
      variants: [],
      tags: [],
    });
    await repo.upsert({
      sku: 'SRC-002',
      title: 'WooCommerce Product',
      status: 'active',
      source: 'woocommerce',
      variants: [],
      tags: [],
    });

    const shopifyProducts = await repo.list({source: 'shopify'});
    expect(shopifyProducts).toHaveLength(1);
    expect(shopifyProducts[0].source).toBe('shopify');
  });

  it('upserts and finds by externalId+source', async () => {
    const product = await repo.upsert({
      sku: 'EXT-001',
      title: 'External Product',
      status: 'active',
      externalId: 'ext-123',
      source: 'shopify',
      variants: [],
      tags: [],
    });

    const found = await repo.findByExternalId('ext-123', 'shopify');
    expect(found?.id).toBe(product.id);
  });
});
