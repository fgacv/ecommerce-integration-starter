import type {
  EcommerceAdapter,
  ListProductsOptions,
  ListOrdersOptions,
} from '../../domain/ports/adapters.js';
import type {Product} from '../../domain/entities/product.js';
import type {Order} from '../../domain/entities/order.js';
import type {Inventory} from '../../domain/entities/inventory.js';

export class MockEcommerceAdapter implements EcommerceAdapter {
  readonly source = 'mock-ecommerce';

  readonly upsertedProducts: Product[] = [];
  readonly upsertedOrders: Order[] = [];
  readonly updatedInventory: Inventory[] = [];

  private readonly products = new Map<string, Product>();
  private readonly orders = new Map<string, Order>();
  private readonly inventory = new Map<string, Inventory[]>();

  async listProducts(options?: ListProductsOptions): Promise<Product[]> {
    void options;
    return [...this.products.values()];
  }

  async getProduct(externalId: string): Promise<Product | null> {
    return this.products.get(externalId) ?? null;
  }

  async upsertProduct(product: Product): Promise<Product> {
    this.products.set(product.sku, product);
    this.upsertedProducts.push(product);
    return product;
  }

  async listOrders(options?: ListOrdersOptions): Promise<Order[]> {
    void options;
    return [...this.orders.values()];
  }

  async getOrder(externalId: string): Promise<Order | null> {
    return this.orders.get(externalId) ?? null;
  }

  async upsertOrder(order: Order): Promise<Order> {
    this.orders.set(order.externalId, order);
    this.upsertedOrders.push(order);
    return order;
  }

  async updateInventory(inventory: Inventory): Promise<Inventory> {
    const existing = this.inventory.get(inventory.sku) ?? [];
    const idx = existing.findIndex((i) => i.warehouseId === inventory.warehouseId);
    if (idx === -1) {
      existing.push(inventory);
    } else {
      existing[idx] = inventory;
    }
    this.inventory.set(inventory.sku, existing);
    this.updatedInventory.push(inventory);
    return inventory;
  }

  async getInventory(sku: string): Promise<Inventory[]> {
    return this.inventory.get(sku) ?? [];
  }
}
