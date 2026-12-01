import type {ErpAdapter, EcommerceAdapter} from '../domain/ports/adapters.js';
import type {OrderRepository} from '../domain/ports/repositories.js';

export interface SyncOrdersOptions {
  source: string;
  externalId?: string; // if set, sync single order; else sync all
}

export interface SyncOrdersResult {
  synced: number;
  failed: number;
}

export async function syncOrders(
  options: SyncOrdersOptions,
  deps: {
    erp: ErpAdapter;
    ecommerce: EcommerceAdapter;
    orders: OrderRepository;
  },
): Promise<SyncOrdersResult> {
  let synced = 0;
  let failed = 0;

  const shouldSyncAll = !options.externalId || options.externalId === 'all';
  const rawList = shouldSyncAll
    ? await deps.erp.listOrders()
    : [await deps.erp.getOrder(options.externalId!)];

  const orders = rawList.filter(
    (o): o is NonNullable<typeof o> => o !== null && o !== undefined,
  );

  for (const order of orders) {
    try {
      // Strip generated fields before upsert
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const {id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...orderData} = order;
      await deps.orders.upsert(orderData);
      await deps.ecommerce.upsertOrder(order);
      synced++;
    } catch {
      // Individual order failures don't abort the whole sync
      failed++;
    }
  }

  return {synced, failed};
}
