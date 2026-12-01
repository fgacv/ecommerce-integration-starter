import type {ErpAdapter, EcommerceAdapter} from '../domain/ports/adapters.js';
import type {ProductRepository} from '../domain/ports/repositories.js';

export interface SyncProductsOptions {
  source: string;
  externalId?: string; // if set, sync single product; else sync all
}

export interface SyncProductsResult {
  synced: number;
  failed: number;
}

export async function syncProducts(
  options: SyncProductsOptions,
  deps: {
    erp: ErpAdapter;
    ecommerce: EcommerceAdapter;
    products: ProductRepository;
  },
): Promise<SyncProductsResult> {
  let synced = 0;
  let failed = 0;

  const shouldSyncAll = !options.externalId || options.externalId === 'all';
  const rawList = shouldSyncAll
    ? await deps.erp.listProducts()
    : [await deps.erp.getProduct(options.externalId!)];

  const products = rawList.filter(
    (p): p is NonNullable<typeof p> => p !== null && p !== undefined,
  );

  for (const product of products) {
    try {
      // Strip generated fields before upsert
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const {id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...productData} = product;
      await deps.products.upsert(productData);
      await deps.ecommerce.upsertProduct(product);
      synced++;
    } catch {
      // Individual product failures don't abort the whole sync
      failed++;
    }
  }

  return {synced, failed};
}
