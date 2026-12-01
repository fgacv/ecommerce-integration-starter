import type {
  ErpAdapter,
  ListProductsOptions,
  ListOrdersOptions,
} from '../../domain/ports/adapters.js';
import type {Product} from '../../domain/entities/product.js';
import type {Order} from '../../domain/entities/order.js';
import type {Inventory} from '../../domain/entities/inventory.js';
import {NotFoundError} from '../../domain/errors/domain-errors.js';
import {seedProducts, seedOrders, seedInventory} from './seed.js';

export class MockErpAdapter implements ErpAdapter {
  readonly source = 'mock-erp';

  private readonly products = new Map<string, Product>(
    seedProducts.map((p) => [p.id, {...p}]),
  );

  private readonly orders = new Map<string, Order>(
    seedOrders.map((o) => [o.externalId, {...o}]),
  );

  /** Keyed by SKU for fast getInventory(sku) lookups */
  private readonly inventory = new Map<string, Inventory[]>();

  constructor() {
    for (const inv of seedInventory) {
      const existing = this.inventory.get(inv.sku) ?? [];
      existing.push({...inv});
      this.inventory.set(inv.sku, existing);
    }
  }

  async listProducts(options?: ListProductsOptions): Promise<Product[]> {
    let products = [...this.products.values()];
    if (options?.updatedAfter) {
      products = products.filter(
        (p) => p.updatedAt > options.updatedAfter!,
      );
    }
    if (options?.limit !== undefined) {
      products = products.slice(0, options.limit);
    }
    return products;
  }

  async getProduct(externalId: string): Promise<Product | null> {
    return this.products.get(externalId) ?? null;
  }

  async listOrders(options?: ListOrdersOptions): Promise<Order[]> {
    let orders = [...this.orders.values()];
    if (options?.status) {
      orders = orders.filter((o) => o.status === options.status);
    }
    if (options?.updatedAfter) {
      orders = orders.filter((o) => o.updatedAt > options.updatedAfter!);
    }
    if (options?.limit !== undefined) {
      orders = orders.slice(0, options.limit);
    }
    return orders;
  }

  async getOrder(externalId: string): Promise<Order | null> {
    return this.orders.get(externalId) ?? null;
  }

  async updateOrderStatus(externalId: string, status: string): Promise<Order> {
    const order = this.orders.get(externalId);
    if (!order) throw new NotFoundError('order', externalId);
    const updated: Order = {
      ...order,
      status: status as Order['status'],
      updatedAt: new Date(),
    };
    this.orders.set(externalId, updated);
    return updated;
  }

  async getInventory(sku: string): Promise<Inventory[]> {
    return this.inventory.get(sku) ?? [];
  }

  async adjustInventory(
    sku: string,
    delta: number,
    warehouseId: string,
  ): Promise<Inventory> {
    const records = this.inventory.get(sku) ?? [];
    const idx = records.findIndex((i) => i.warehouseId === warehouseId);

    if (idx === -1) {
      // Create a new inventory record for this SKU/warehouse
      const newRecord: Inventory = {
        id: `inv-${sku}-${warehouseId}`.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
        variantId: sku,
        sku,
        quantity: Math.max(0, delta),
        warehouseId,
        updatedAt: new Date(),
      };
      records.push(newRecord);
      this.inventory.set(sku, records);
      return newRecord;
    }

    const existing = records[idx];
    const updated: Inventory = {
      ...existing,
      quantity: Math.max(0, existing.quantity + delta),
      updatedAt: new Date(),
    };
    records[idx] = updated;
    this.inventory.set(sku, records);
    return updated;
  }
}
