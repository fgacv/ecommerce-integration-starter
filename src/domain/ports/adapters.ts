import type {Product} from '../entities/product.js';
import type {Order} from '../entities/order.js';
import type {Inventory} from '../entities/inventory.js';

export interface ListProductsOptions {
  limit?: number;
  cursor?: string;
  updatedAfter?: Date;
}

export interface ListOrdersOptions {
  limit?: number;
  cursor?: string;
  status?: string;
  updatedAfter?: Date;
}

export interface EcommerceAdapter {
  readonly source: string;

  // Products
  listProducts(options?: ListProductsOptions): Promise<Product[]>;
  getProduct(externalId: string): Promise<Product | null>;
  upsertProduct(product: Product): Promise<Product>;

  // Orders
  listOrders(options?: ListOrdersOptions): Promise<Order[]>;
  getOrder(externalId: string): Promise<Order | null>;
  upsertOrder(order: Order): Promise<Order>;

  // Inventory
  updateInventory(inventory: Inventory): Promise<Inventory>;
  getInventory(sku: string): Promise<Inventory[]>;
}

export interface ErpAdapter {
  readonly source: string;

  // Products
  listProducts(options?: ListProductsOptions): Promise<Product[]>;
  getProduct(externalId: string): Promise<Product | null>;

  // Orders
  listOrders(options?: ListOrdersOptions): Promise<Order[]>;
  getOrder(externalId: string): Promise<Order | null>;
  updateOrderStatus(externalId: string, status: string): Promise<Order>;

  // Inventory
  getInventory(sku: string): Promise<Inventory[]>;
  adjustInventory(sku: string, delta: number, warehouseId: string): Promise<Inventory>;
}
