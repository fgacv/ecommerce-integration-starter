import {
  PrismaProductRepository,
  PrismaOrderRepository,
  PrismaInventoryRepository,
  PrismaSyncEventRepository,
  PrismaWebhookEventRepository,
} from '../repositories/prisma/index.js';
import type {ProductRepository} from '../domain/ports/repositories.js';
import type {OrderRepository} from '../domain/ports/repositories.js';
import type {InventoryRepository} from '../domain/ports/repositories.js';
import type {SyncEventRepository} from '../domain/ports/repositories.js';
import type {WebhookEventRepository} from '../domain/ports/repositories.js';

export interface Container {
  readonly products: ProductRepository;
  readonly orders: OrderRepository;
  readonly inventory: InventoryRepository;
  readonly syncEvents: SyncEventRepository;
  readonly webhookEvents: WebhookEventRepository;
}

export function buildContainer(): Container {
  return {
    products: new PrismaProductRepository(),
    orders: new PrismaOrderRepository(),
    inventory: new PrismaInventoryRepository(),
    syncEvents: new PrismaSyncEventRepository(),
    webhookEvents: new PrismaWebhookEventRepository(),
  };
}
