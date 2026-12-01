import {describe, it, expect, vi, beforeEach} from 'vitest';
import type {ErpAdapter, EcommerceAdapter} from '../../../src/domain/ports/adapters.js';
import type {ProductRepository} from '../../../src/domain/ports/repositories.js';
import type {Product} from '../../../src/domain/entities/product.js';
import {syncProducts} from '../../../src/workflows/sync-products.js';

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'prod-1',
    externalId: 'ext-1',
    source: 'erp',
    sku: 'SKU-001',
    title: 'Test Product',
    status: 'active',
    variants: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function makeMockErp(products: Product[]): ErpAdapter {
  return {
    source: 'mock-erp',
    listProducts: vi.fn().mockResolvedValue(products),
    getProduct: vi.fn().mockImplementation(async (id: string) =>
      products.find((p) => p.externalId === id) ?? null,
    ),
    listOrders: vi.fn().mockResolvedValue([]),
    getOrder: vi.fn().mockResolvedValue(null),
    updateOrderStatus: vi.fn(),
    getInventory: vi.fn().mockResolvedValue([]),
    adjustInventory: vi.fn(),
  };
}

function makeMockEcommerce(): EcommerceAdapter {
  return {
    source: 'mock-ecommerce',
    listProducts: vi.fn().mockResolvedValue([]),
    getProduct: vi.fn().mockResolvedValue(null),
    upsertProduct: vi.fn().mockImplementation(async (p: Product) => p),
    listOrders: vi.fn().mockResolvedValue([]),
    getOrder: vi.fn().mockResolvedValue(null),
    upsertOrder: vi.fn(),
    updateInventory: vi.fn(),
    getInventory: vi.fn().mockResolvedValue([]),
  };
}

function makeMockProducts(): ProductRepository {
  return {
    upsert: vi.fn().mockImplementation(async (data) => ({
      id: 'prod-1',
      createdAt: new Date(),
      updatedAt: new Date(),
      ...data,
    })),
    findById: vi.fn().mockResolvedValue(null),
    findByExternalId: vi.fn().mockResolvedValue(null),
    findBySku: vi.fn().mockResolvedValue(null),
    list: vi.fn().mockResolvedValue([]),
  };
}

describe('syncProducts workflow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('syncs all products from ERP and returns {synced, failed} counts', async () => {
    const products = [makeProduct({id: 'p1', sku: 'SKU-1'}), makeProduct({id: 'p2', sku: 'SKU-2'})];
    const erp = makeMockErp(products);
    const ecommerce = makeMockEcommerce();
    const repo = makeMockProducts();

    const result = await syncProducts(
      {source: 'erp'},
      {erp, ecommerce, products: repo},
    );

    expect(result).toEqual({synced: 2, failed: 0});
    expect(erp.listProducts).toHaveBeenCalledOnce();
    expect(repo.upsert).toHaveBeenCalledTimes(2);
    expect(ecommerce.upsertProduct).toHaveBeenCalledTimes(2);
  });

  it('syncs a single product when externalId is provided', async () => {
    const product = makeProduct({externalId: 'ext-42'});
    const erp = makeMockErp([product]);
    const ecommerce = makeMockEcommerce();
    const repo = makeMockProducts();

    const result = await syncProducts(
      {source: 'erp', externalId: 'ext-42'},
      {erp, ecommerce, products: repo},
    );

    expect(result).toEqual({synced: 1, failed: 0});
    expect(erp.getProduct).toHaveBeenCalledWith('ext-42');
    expect(erp.listProducts).not.toHaveBeenCalled();
  });

  it('increments failed and continues when ecommerce.upsertProduct throws', async () => {
    const products = [makeProduct({id: 'p1', sku: 'SKU-1'}), makeProduct({id: 'p2', sku: 'SKU-2'})];
    const erp = makeMockErp(products);
    const ecommerce = makeMockEcommerce();
    const repo = makeMockProducts();

    // First upsert succeeds, second throws
    vi.mocked(ecommerce.upsertProduct)
      .mockResolvedValueOnce(products[0])
      .mockRejectedValueOnce(new Error('ecommerce error'));

    const result = await syncProducts(
      {source: 'erp'},
      {erp, ecommerce, products: repo},
    );

    // One succeeded, one failed — sync continues after individual failure
    expect(result).toEqual({synced: 1, failed: 1});
  });

  it('increments failed when product repo upsert throws', async () => {
    const products = [makeProduct()];
    const erp = makeMockErp(products);
    const ecommerce = makeMockEcommerce();
    const repo = makeMockProducts();

    vi.mocked(repo.upsert).mockRejectedValueOnce(new Error('DB error'));

    const result = await syncProducts(
      {source: 'erp'},
      {erp, ecommerce, products: repo},
    );

    expect(result).toEqual({synced: 0, failed: 1});
    // If repo.upsert throws, ecommerce.upsertProduct should not be called for that product
    expect(ecommerce.upsertProduct).not.toHaveBeenCalled();
  });

  it('returns {synced: 0, failed: 0} when ERP returns empty list', async () => {
    const erp = makeMockErp([]);
    const ecommerce = makeMockEcommerce();
    const repo = makeMockProducts();

    const result = await syncProducts({source: 'erp'}, {erp, ecommerce, products: repo});

    expect(result).toEqual({synced: 0, failed: 0});
  });

  it('skips null result from getProduct', async () => {
    const erp = makeMockErp([]);
    vi.mocked(erp.getProduct).mockResolvedValueOnce(null);
    const ecommerce = makeMockEcommerce();
    const repo = makeMockProducts();

    const result = await syncProducts(
      {source: 'erp', externalId: 'does-not-exist'},
      {erp, ecommerce, products: repo},
    );

    expect(result).toEqual({synced: 0, failed: 0});
  });
});
