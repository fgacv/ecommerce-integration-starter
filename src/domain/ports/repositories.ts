import type {Product} from '../entities/product.js';
import type {Order} from '../entities/order.js';
import type {Inventory} from '../entities/inventory.js';
import type {SyncEvent, SyncStatus} from '../entities/sync-event.js';
import type {WebhookEvent} from '../entities/webhook-event.js';

export interface ProductRepository {
  findById(id: string): Promise<Product | null>;
  findByExternalId(externalId: string, source: string): Promise<Product | null>;
  findBySku(sku: string): Promise<Product | null>;
  upsert(product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>): Promise<Product>;
  list(filter?: {source?: string; status?: string}): Promise<Product[]>;
}

export interface OrderRepository {
  findById(id: string): Promise<Order | null>;
  findByExternalId(externalId: string, source: string): Promise<Order | null>;
  upsert(order: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>): Promise<Order>;
  list(filter?: {source?: string; status?: string}): Promise<Order[]>;
}

export interface InventoryRepository {
  findByVariantId(variantId: string): Promise<Inventory | null>;
  findBySku(sku: string): Promise<Inventory[]>;
  upsert(inventory: Omit<Inventory, 'id' | 'updatedAt'>): Promise<Inventory>;
  list(filter?: {warehouseId?: string}): Promise<Inventory[]>;
}

export interface SyncEventRepository {
  create(event: Omit<SyncEvent, 'id' | 'createdAt'>): Promise<SyncEvent>;
  findById(id: string): Promise<SyncEvent | null>;
  updateStatus(id: string, status: SyncStatus, error?: string): Promise<SyncEvent>;
  listFailed(): Promise<SyncEvent[]>;
  list(filter?: {entityType?: string; source?: string; status?: string}): Promise<SyncEvent[]>;
}

export interface WebhookEventRepository {
  findByExternalId(externalId: string, source: string): Promise<WebhookEvent | null>;
  create(event: Omit<WebhookEvent, 'id' | 'createdAt'>): Promise<WebhookEvent>;
  updateStatus(id: string, status: string, processedAt?: Date): Promise<WebhookEvent>;
}
