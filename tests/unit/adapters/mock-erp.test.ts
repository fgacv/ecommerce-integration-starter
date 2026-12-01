import {describe, it, expect, beforeEach} from 'vitest';
import {MockErpAdapter} from '../../../src/adapters/mock-erp/index.js';
import {seedProducts, seedInventory} from '../../../src/adapters/mock-erp/index.js';
import {NotFoundError} from '../../../src/domain/errors/domain-errors.js';

describe('MockErpAdapter', () => {
  let adapter: MockErpAdapter;

  beforeEach(() => {
    adapter = new MockErpAdapter();
  });

  describe('listProducts()', () => {
    it('returns all 10 seed products', async () => {
      const products = await adapter.listProducts();
      expect(products).toHaveLength(10);
    });

    it('respects limit option', async () => {
      const products = await adapter.listProducts({limit: 3});
      expect(products).toHaveLength(3);
    });

    it('filters by updatedAfter', async () => {
      const cutoff = new Date('2024-02-01');
      const products = await adapter.listProducts({updatedAfter: cutoff});
      expect(products.every((p) => p.updatedAt > cutoff)).toBe(true);
      expect(products.length).toBeGreaterThan(0);
    });
  });

  describe('getProduct()', () => {
    it('returns product by id', async () => {
      const product = await adapter.getProduct('prod-001');
      expect(product).not.toBeNull();
      expect(product!.sku).toBe('SHIRT-BLK-M');
    });

    it('returns null for unknown id', async () => {
      const product = await adapter.getProduct('nonexistent-id');
      expect(product).toBeNull();
    });

    it('returns all seed product ids', async () => {
      for (const seed of seedProducts) {
        const product = await adapter.getProduct(seed.id);
        expect(product).not.toBeNull();
        expect(product!.id).toBe(seed.id);
      }
    });
  });

  describe('listOrders()', () => {
    it('returns all 20 seed orders', async () => {
      const orders = await adapter.listOrders();
      expect(orders).toHaveLength(20);
    });

    it('filters by status: pending', async () => {
      const orders = await adapter.listOrders({status: 'pending'});
      expect(orders.length).toBeGreaterThan(0);
      expect(orders.every((o) => o.status === 'pending')).toBe(true);
    });

    it('filters by status: delivered', async () => {
      const orders = await adapter.listOrders({status: 'delivered'});
      expect(orders.length).toBeGreaterThan(0);
      expect(orders.every((o) => o.status === 'delivered')).toBe(true);
    });

    it('filters by status: processing', async () => {
      const orders = await adapter.listOrders({status: 'processing'});
      expect(orders.length).toBeGreaterThan(0);
      expect(orders.every((o) => o.status === 'processing')).toBe(true);
    });

    it('returns empty array for unknown status', async () => {
      const orders = await adapter.listOrders({status: 'nonexistent'});
      expect(orders).toHaveLength(0);
    });
  });

  describe('getOrder()', () => {
    it('returns order by externalId', async () => {
      const order = await adapter.getOrder('ERP-10001');
      expect(order).not.toBeNull();
      expect(order!.id).toBe('ord-001');
    });

    it('returns null for unknown externalId', async () => {
      const order = await adapter.getOrder('nonexistent');
      expect(order).toBeNull();
    });
  });

  describe('updateOrderStatus()', () => {
    it('updates order status', async () => {
      const updated = await adapter.updateOrderStatus('ERP-10004', 'processing');
      expect(updated.status).toBe('processing');
      expect(updated.externalId).toBe('ERP-10004');
    });

    it('persists the updated status', async () => {
      await adapter.updateOrderStatus('ERP-10015', 'confirmed');
      const order = await adapter.getOrder('ERP-10015');
      expect(order!.status).toBe('confirmed');
    });

    it('throws NotFoundError for unknown order', async () => {
      await expect(
        adapter.updateOrderStatus('nonexistent', 'shipped'),
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('getInventory()', () => {
    it('returns inventory records for a known SKU', async () => {
      const records = await adapter.getInventory('SHIRT-BLK-M-V1');
      expect(records.length).toBe(2);
      const warehouseIds = records.map((r) => r.warehouseId).sort();
      expect(warehouseIds).toEqual(['WH-EAST', 'WH-WEST']);
    });

    it('returns empty array for unknown SKU', async () => {
      const records = await adapter.getInventory('NONEXISTENT-SKU');
      expect(records).toHaveLength(0);
    });

    it('seed covers all variants across 2 warehouses', () => {
      const skus = new Set(seedInventory.map((i) => i.sku));
      const warehouses = new Set(seedInventory.map((i) => i.warehouseId));
      expect(warehouses.has('WH-EAST')).toBe(true);
      expect(warehouses.has('WH-WEST')).toBe(true);
      expect(skus.size).toBeGreaterThanOrEqual(10);
    });
  });

  describe('adjustInventory()', () => {
    it('increases inventory quantity', async () => {
      const before = await adapter.getInventory('SHIRT-BLK-M-V1');
      const eastBefore = before.find((i) => i.warehouseId === 'WH-EAST')!;

      const result = await adapter.adjustInventory('SHIRT-BLK-M-V1', 10, 'WH-EAST');
      expect(result.quantity).toBe(eastBefore.quantity + 10);
    });

    it('decreases inventory quantity', async () => {
      const before = await adapter.getInventory('SHIRT-BLK-M-V1');
      const eastBefore = before.find((i) => i.warehouseId === 'WH-EAST')!;

      const result = await adapter.adjustInventory('SHIRT-BLK-M-V1', -5, 'WH-EAST');
      expect(result.quantity).toBe(eastBefore.quantity - 5);
    });

    it('does not go below zero', async () => {
      const result = await adapter.adjustInventory('SHIRT-BLK-M-V1', -9999, 'WH-EAST');
      expect(result.quantity).toBe(0);
    });

    it('creates new record for new warehouse', async () => {
      const result = await adapter.adjustInventory('SHIRT-BLK-M-V1', 5, 'WH-NEW');
      expect(result.quantity).toBe(5);
      expect(result.warehouseId).toBe('WH-NEW');
    });

    it('persists the adjustment', async () => {
      await adapter.adjustInventory('WALLET-LEATHER-V1', -3, 'WH-EAST');
      const records = await adapter.getInventory('WALLET-LEATHER-V1');
      const east = records.find((i) => i.warehouseId === 'WH-EAST')!;
      expect(east.quantity).toBe(22); // 25 - 3
    });
  });
});
