import {MockErpAdapter} from './src/adapters/mock-erp/index.js';
import {MockEcommerceAdapter} from './src/adapters/mock-ecommerce/index.js';

async function runDemo(): Promise<void> {
  console.log('=== Ecommerce Integration Starter — Demo Sync ===\n');

  const erp = new MockErpAdapter();
  const ecommerce = new MockEcommerceAdapter();

  // Sync products
  const products = await erp.listProducts();
  console.log(`Found ${products.length} products in ERP`);
  for (const product of products) {
    await ecommerce.upsertProduct(product);
  }
  console.log(`Synced ${ecommerce.upsertedProducts.length} products to ecommerce\n`);

  // Sync orders
  const orders = await erp.listOrders();
  console.log(`Found ${orders.length} orders in ERP`);
  for (const order of orders) {
    await ecommerce.upsertOrder(order);
  }
  console.log(`Synced ${ecommerce.upsertedOrders.length} orders to ecommerce\n`);

  // Sync inventory for each product's variants
  let inventorySynced = 0;
  for (const product of products) {
    for (const variant of product.variants) {
      const records = await erp.getInventory(variant.sku);
      for (const inv of records) {
        await ecommerce.updateInventory(inv);
        inventorySynced++;
      }
    }
  }
  console.log(`Synced ${inventorySynced} inventory records to ecommerce\n`);

  // Summary table
  console.log('=== Sync Summary ===');
  console.log(`Products synced  : ${ecommerce.upsertedProducts.length}/${products.length}`);
  console.log(`Orders synced    : ${ecommerce.upsertedOrders.length}/${orders.length}`);
  console.log(`Inventory synced : ${ecommerce.updatedInventory.length} records`);
  console.log('\nSample products synced:');
  for (const p of ecommerce.upsertedProducts.slice(0, 3)) {
    console.log(`  - [${p.sku}] ${p.title} (${p.variants.length} variant(s))`);
  }
  console.log('\nSample orders synced:');
  for (const o of ecommerce.upsertedOrders.slice(0, 3)) {
    console.log(
      `  - [${o.externalId}] ${o.status} — $${(o.totalPrice / 100).toFixed(2)} ${o.currency}`,
    );
  }

  console.log('\n✓ Demo completed successfully');
}

runDemo().catch((err: unknown) => {
  console.error('Demo failed:', err);
  process.exit(1);
});
