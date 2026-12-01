import {describe, it, expect, beforeEach} from 'vitest';
import {MockEcommerceAdapter} from '../../../src/adapters/mock-ecommerce/index.js';
import type {Product} from '../../../src/domain/entities/product.js';
import type {Order} from '../../../src/domain/entities/order.js';
import type {Inventory} from '../../../src/domain/entities/inventory.js';

const makeProduct = (overrides: Partial<Product> = {}): Product => ({
  id: 'test-prod-1',
  sku: 'TEST-SKU-001',
  title: 'Test Product',
  status: 'active',
  variants: [
    {id: 'var-t1', sku: 'TEST-SKU-001-V1', title: 'Default', price: 1000, inventoryQuantity: 5},
  ],
  tags: ['test'],
  source: 'erp',
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
  ...overrides,
});

const makeOrder = (overrides: Partial<Order> = {}): Order => ({
  id: 'test-ord-1',
  externalId: 'EXT-001',
  source: 'erp',
  status: 'pending',
  customer: {email: 'test@example.com', firstName: 'Test', lastName: 'User'},
  lineItems: [
    {id: 'li-t1', sku: 'TEST-SKU-001', title: 'Test Product', quantity: 1, unitPrice: 1000, totalPrice: 1000},
  ],
  totalPrice: 1000,
  currency: 'USD',
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
  ...overrides,
});

const makeInventory = (overrides: Partial<Inventory> = {}): Inventory => ({
  id: 'inv-t1',
  variantId: 'var-t1',
  sku: 'TEST-SKU-001-V1',
  quantity: 10,
  warehouseId: 'WH-EAST',
  updatedAt: new Date('2024-01-01'),
  ...overrides,
});

describe('MockEcommerceAdapter', () => {
  let adapter: MockEcommerceAdapter;

  beforeEach(() => {
    adapter = new MockEcommerceAdapter();
  });

  describe('upsertProduct()', () => {
    it('records the product and returns it', async () => {
      const product = makeProduct();
      const result = await adapter.upsertProduct(product);
      expect(result.sku).toBe('TEST-SKU-001');
    });

    it('appended to upsertedProducts array', async () => {
      expect(adapter.upsertedProducts).toHaveLength(0);
      await adapter.upsertProduct(makeProduct());
      expect(adapter.upsertedProducts).toHaveLength(1);
    });

    it('accumulates multiple upserts in upsertedProducts', async () => {
      await adapter.upsertProduct(makeProduct({id: 'p1', sku: 'SKU-1'}));
      await adapter.upsertProduct(makeProduct({id: 'p2', sku: 'SKU-2'}));
      await adapter.upsertProduct(makeProduct({id: 'p3', sku: 'SKU-3'}));
      expect(adapter.upsertedProducts).toHaveLength(3);
    });

    it('appears in listProducts() after upsert', async () => {
      await adapter.upsertProduct(makeProduct());
      const products = await adapter.listProducts();
      expect(products).toHaveLength(1);
      expect(products[0].sku).toBe('TEST-SKU-001');
    });

    it('overwrites existing product with same SKU', async () => {
      await adapter.upsertProduct(makeProduct({title: 'Original'}));
      await adapter.upsertProduct(makeProduct({title: 'Updated'}));

      const products = await adapter.listProducts();
      expect(products).toHaveLength(1);
      expect(products[0].title).toBe('Updated');
      // Both upserts are recorded in the history array
      expect(adapter.upsertedProducts).toHaveLength(2);
    });
  });

  describe('getProduct()', () => {
    it('returns null for unknown externalId', async () => {
      const product = await adapter.getProduct('nonexistent');
      expect(product).toBeNull();
    });

    it('returns product after upsert by SKU', async () => {
      await adapter.upsertProduct(makeProduct());
      const product = await adapter.getProduct('TEST-SKU-001');
      expect(product).not.toBeNull();
      expect(product!.title).toBe('Test Product');
    });
  });

  describe('listProducts()', () => {
    it('returns empty array initially', async () => {
      const products = await adapter.listProducts();
      expect(products).toHaveLength(0);
    });

    it('returns all upserted products', async () => {
      await adapter.upsertProduct(makeProduct({id: 'p1', sku: 'SKU-A'}));
      await adapter.upsertProduct(makeProduct({id: 'p2', sku: 'SKU-B'}));
      const products = await adapter.listProducts();
      expect(products).toHaveLength(2);
    });
  });

  describe('upsertOrder()', () => {
    it('records the order and returns it', async () => {
      const order = makeOrder();
      const result = await adapter.upsertOrder(order);
      expect(result.externalId).toBe('EXT-001');
    });

    it('appended to upsertedOrders array', async () => {
      expect(adapter.upsertedOrders).toHaveLength(0);
      await adapter.upsertOrder(makeOrder());
      expect(adapter.upsertedOrders).toHaveLength(1);
    });

    it('appears in listOrders() after upsert', async () => {
      await adapter.upsertOrder(makeOrder());
      const orders = await adapter.listOrders();
      expect(orders).toHaveLength(1);
    });
  });

  describe('getOrder()', () => {
    it('returns null for unknown externalId', async () => {
      const order = await adapter.getOrder('nonexistent');
      expect(order).toBeNull();
    });

    it('returns order after upsert', async () => {
      await adapter.upsertOrder(makeOrder());
      const order = await adapter.getOrder('EXT-001');
      expect(order).not.toBeNull();
    });
  });

  describe('updateInventory()', () => {
    it('stores the inventory record', async () => {
      const inv = makeInventory();
      const result = await adapter.updateInventory(inv);
      expect(result.sku).toBe('TEST-SKU-001-V1');
      expect(result.quantity).toBe(10);
    });

    it('appended to updatedInventory array', async () => {
      expect(adapter.updatedInventory).toHaveLength(0);
      await adapter.updateInventory(makeInventory());
      expect(adapter.updatedInventory).toHaveLength(1);
    });

    it('returns inventory via getInventory() after update', async () => {
      await adapter.updateInventory(makeInventory());
      const records = await adapter.getInventory('TEST-SKU-001-V1');
      expect(records).toHaveLength(1);
      expect(records[0].warehouseId).toBe('WH-EAST');
    });
  });

  describe('getInventory()', () => {
    it('returns empty array for unknown SKU', async () => {
      const records = await adapter.getInventory('NONEXISTENT');
      expect(records).toHaveLength(0);
    });

    it('returns all warehouses for a given SKU', async () => {
      await adapter.updateInventory(makeInventory({warehouseId: 'WH-EAST', id: 'inv-east'}));
      await adapter.updateInventory(makeInventory({warehouseId: 'WH-WEST', id: 'inv-west'}));
      const records = await adapter.getInventory('TEST-SKU-001-V1');
      expect(records).toHaveLength(2);
    });
  });
});
