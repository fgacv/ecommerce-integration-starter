import {describe, it, expect, vi, beforeEach} from 'vitest';
import type {ErpAdapter, EcommerceAdapter} from '../../../src/domain/ports/adapters.js';
import type {OrderRepository} from '../../../src/domain/ports/repositories.js';
import type {Order} from '../../../src/domain/entities/order.js';
import {syncOrders} from '../../../src/workflows/sync-orders.js';

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 'order-1',
    externalId: 'ext-ord-1',
    source: 'erp',
    status: 'confirmed',
    customer: {email: 'test@example.com'},
    lineItems: [],
    totalPrice: 1000,
    currency: 'USD',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function makeMockErp(orders: Order[]): ErpAdapter {
  return {
    source: 'mock-erp',
    listProducts: vi.fn().mockResolvedValue([]),
    getProduct: vi.fn().mockResolvedValue(null),
    listOrders: vi.fn().mockResolvedValue(orders),
    getOrder: vi.fn().mockImplementation(async (id: string) =>
      orders.find((o) => o.externalId === id) ?? null,
    ),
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
    upsertProduct: vi.fn(),
    listOrders: vi.fn().mockResolvedValue([]),
    getOrder: vi.fn().mockResolvedValue(null),
    upsertOrder: vi.fn().mockImplementation(async (o: Order) => o),
    updateInventory: vi.fn(),
    getInventory: vi.fn().mockResolvedValue([]),
  };
}

function makeMockOrders(): OrderRepository {
  return {
    upsert: vi.fn().mockImplementation(async (data) => ({
      id: 'order-1',
      createdAt: new Date(),
      updatedAt: new Date(),
      ...data,
    })),
    findById: vi.fn().mockResolvedValue(null),
    findByExternalId: vi.fn().mockResolvedValue(null),
    list: vi.fn().mockResolvedValue([]),
  };
}

describe('syncOrders workflow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('syncs all orders from ERP and returns {synced, failed} counts', async () => {
    const orders = [
      makeOrder({id: 'o1', externalId: 'ext-1'}),
      makeOrder({id: 'o2', externalId: 'ext-2'}),
    ];
    const erp = makeMockErp(orders);
    const ecommerce = makeMockEcommerce();
    const repo = makeMockOrders();

    const result = await syncOrders({source: 'erp'}, {erp, ecommerce, orders: repo});

    expect(result).toEqual({synced: 2, failed: 0});
    expect(erp.listOrders).toHaveBeenCalledOnce();
    expect(repo.upsert).toHaveBeenCalledTimes(2);
    expect(ecommerce.upsertOrder).toHaveBeenCalledTimes(2);
  });

  it('syncs a single order when externalId is provided', async () => {
    const order = makeOrder({externalId: 'ext-ord-99'});
    const erp = makeMockErp([order]);
    const ecommerce = makeMockEcommerce();
    const repo = makeMockOrders();

    const result = await syncOrders(
      {source: 'erp', externalId: 'ext-ord-99'},
      {erp, ecommerce, orders: repo},
    );

    expect(result).toEqual({synced: 1, failed: 0});
    expect(erp.getOrder).toHaveBeenCalledWith('ext-ord-99');
    expect(erp.listOrders).not.toHaveBeenCalled();
  });

  it('increments failed and continues when ecommerce.upsertOrder throws', async () => {
    const orders = [
      makeOrder({id: 'o1', externalId: 'ext-1'}),
      makeOrder({id: 'o2', externalId: 'ext-2'}),
    ];
    const erp = makeMockErp(orders);
    const ecommerce = makeMockEcommerce();
    const repo = makeMockOrders();

    vi.mocked(ecommerce.upsertOrder)
      .mockResolvedValueOnce(orders[0])
      .mockRejectedValueOnce(new Error('ecommerce error'));

    const result = await syncOrders({source: 'erp'}, {erp, ecommerce, orders: repo});

    expect(result).toEqual({synced: 1, failed: 1});
  });

  it('returns {synced: 0, failed: 0} when ERP returns empty list', async () => {
    const erp = makeMockErp([]);
    const ecommerce = makeMockEcommerce();
    const repo = makeMockOrders();

    const result = await syncOrders({source: 'erp'}, {erp, ecommerce, orders: repo});

    expect(result).toEqual({synced: 0, failed: 0});
  });
});
