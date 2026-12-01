import type {ErpAdapter, EcommerceAdapter} from '../domain/ports/adapters.js';
import type {InventoryRepository} from '../domain/ports/repositories.js';

export interface SyncInventoryOptions {
  source: string;
  externalId?: string; // if set, treat as SKU to sync; else sync all SKUs
}

export interface SyncInventoryResult {
  synced: number;
  failed: number;
}

export async function syncInventory(
  options: SyncInventoryOptions,
  deps: {
    erp: ErpAdapter;
    ecommerce: EcommerceAdapter;
    inventory: InventoryRepository;
  },
): Promise<SyncInventoryResult> {
  let synced = 0;
  let failed = 0;

  const shouldSyncAll = !options.externalId || options.externalId === 'all';

  let skus: string[];
  if (!shouldSyncAll) {
    skus = [options.externalId!];
  } else {
    // Collect all unique SKUs from ERP products
    const products = await deps.erp.listProducts();
    const skuSet = new Set<string>();
    for (const product of products) {
      for (const variant of product.variants) {
        skuSet.add(variant.sku);
      }
    }
    skus = [...skuSet];
  }

  for (const sku of skus) {
    const records = await deps.erp.getInventory(sku);
    for (const record of records) {
      try {
        // Strip generated fields before upsert
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const {id: _id, updatedAt: _updatedAt, ...inventoryData} = record;
        await deps.inventory.upsert(inventoryData);
        await deps.ecommerce.updateInventory(record);
        synced++;
      } catch {
        // Individual inventory record failures don't abort the whole sync
        failed++;
      }
    }
  }

  return {synced, failed};
}
