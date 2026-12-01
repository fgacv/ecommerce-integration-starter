import {MockErpAdapter} from './src/adapters/mock-erp/index.js';
import {MockEcommerceAdapter} from './src/adapters/mock-ecommerce/index.js';
import {syncProducts, syncOrders, syncInventory} from './src/workflows/index.js';

// In-memory stub implementations of repositories — no DB required for the demo.
import type {
  ProductRepository,
  OrderRepository,
  InventoryRepository,
} from './src/domain/ports/repositories.js';
import type {Product} from './src/domain/entities/product.js';
import type {Order} from './src/domain/entities/order.js';
import type {Inventory} from './src/domain/entities/inventory.js';

function makeInMemoryProductRepo(): ProductRepository {
  const store = new Map<string, Product>();
  return {
    async upsert(data) {
      const existing = [...store.values()].find((p) => p.sku === data.sku);
      const product: Product = {
        id: existing?.id ?? `prod-${store.size + 1}`,
        createdAt: existing?.createdAt ?? new Date(),
        updatedAt: new Date(),
        ...data,
      };
      store.set(product.id, product);
      return product;
    },
    async findById(id) { return store.get(id) ?? null; },
    async findByExternalId(externalId) {
      return [...store.values()].find((p) => p.externalId === externalId) ?? null;
    },
    async findBySku(sku) {
      return [...store.values()].find((p) => p.sku === sku) ?? null;
    },
    async list() { return [...store.values()]; },
  };
}

function makeInMemoryOrderRepo(): OrderRepository {
  const store = new Map<string, Order>();
  return {
    async upsert(data) {
      const existing = [...store.values()].find((o) => o.externalId === data.externalId);
      const order: Order = {
        id: existing?.id ?? `order-${store.size + 1}`,
        createdAt: existing?.createdAt ?? new Date(),
        updatedAt: new Date(),
        ...data,
      };
      store.set(order.id, order);
      return order;
    },
    async findById(id) { return store.get(id) ?? null; },
    async findByExternalId(externalId) {
      return [...store.values()].find((o) => o.externalId === externalId) ?? null;
    },
    async list() { return [...store.values()]; },
  };
}

function makeInMemoryInventoryRepo(): InventoryRepository {
  const store = new Map<string, Inventory>();
  return {
    async upsert(data) {
      const key = `${data.sku}-${data.warehouseId}`;
      const existing = store.get(key);
      const record: Inventory = {
        id: existing?.id ?? `inv-${store.size + 1}`,
        updatedAt: new Date(),
        ...data,
      };
      store.set(key, record);
      return record;
    },
    async findByVariantId(variantId) {
      return [...store.values()].find((i) => i.variantId === variantId) ?? null;
    },
    async findBySku(sku) {
      return [...store.values()].filter((i) => i.sku === sku);
    },
    async list() { return [...store.values()]; },
  };
}

async function runDemo(): Promise<void> {
  console.log('=== Ecommerce Integration Starter — Demo Sync ===\n');

  const erp = new MockErpAdapter();
  const ecommerce = new MockEcommerceAdapter();
  const products = makeInMemoryProductRepo();
  const orders = makeInMemoryOrderRepo();
  const inventory = makeInMemoryInventoryRepo();

  // ---------------------------------------------------------------------------
  // Run all three sync workflows
  // ---------------------------------------------------------------------------
  const productsResult = await syncProducts(
    {source: 'mock-erp'},
    {erp, ecommerce, products},
  );

  const ordersResult = await syncOrders(
    {source: 'mock-erp'},
    {erp, ecommerce, orders},
  );

  const inventoryResult = await syncInventory(
    {source: 'mock-erp'},
    {erp, ecommerce, inventory},
  );

  // ---------------------------------------------------------------------------
  // Summary table
  // ---------------------------------------------------------------------------
  console.log('=== Sync Summary ===');
  console.log(
    `${'Entity'.padEnd(10)} | ${'Synced'.padEnd(8)} | ${'Failed'.padEnd(8)}`,
  );
  console.log('-'.repeat(32));
  console.log(
    `${'Products'.padEnd(10)} | ${String(productsResult.synced).padEnd(8)} | ${String(productsResult.failed).padEnd(8)}`,
  );
  console.log(
    `${'Orders'.padEnd(10)} | ${String(ordersResult.synced).padEnd(8)} | ${String(ordersResult.failed).padEnd(8)}`,
  );
  console.log(
    `${'Inventory'.padEnd(10)} | ${String(inventoryResult.synced).padEnd(8)} | ${String(inventoryResult.failed).padEnd(8)}`,
  );

  console.log('\nSample products synced to ecommerce:');
  for (const p of ecommerce.upsertedProducts.slice(0, 3)) {
    console.log(`  - [${p.sku}] ${p.title} (${p.variants.length} variant(s))`);
  }

  console.log('\nSample orders synced to ecommerce:');
  for (const o of ecommerce.upsertedOrders.slice(0, 3)) {
    console.log(
      `  - [${o.externalId}] ${o.status} — $${(o.totalPrice / 100).toFixed(2)} ${o.currency}`,
    );
  }

  console.log('\nInventory records synced to ecommerce:', ecommerce.updatedInventory.length);

  console.log('\n✓ Demo completed successfully');
}

runDemo().catch((err: unknown) => {
  console.error('Demo failed:', err);
  process.exit(1);
});
