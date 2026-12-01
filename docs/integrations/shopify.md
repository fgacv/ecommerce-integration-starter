# Shopify Integration

This document covers the Shopify Admin GraphQL adapter (`ShopifyAdapter`) included in the Ecommerce Integration Starter.

---

## Required Shopify API Scopes

The following OAuth scopes must be granted when creating the Shopify app:

| Scope | Purpose |
|-------|---------|
| `read_products` | List and fetch product data |
| `write_products` | Create/update products via mutation |
| `read_orders` | List and fetch order data |
| `write_inventory` | Update inventory levels |

---

## Webhook Topics

Subscribe to these webhook topics to receive real-time updates:

| Topic | Description |
|-------|-------------|
| `products/create` | A new product was created |
| `products/update` | An existing product was updated |
| `orders/create` | A new order was placed |
| `orders/updated` | An existing order was updated (status change, fulfillment, etc.) |

Always verify the HMAC signature of incoming webhooks using `SHOPIFY_WEBHOOK_SECRET` before processing the payload.

---

## Field Mapping

### Product

| Shopify Field | Canonical Field | Notes |
|---------------|----------------|-------|
| `id` (GID) | `externalId` | Full GID, e.g. `gid://shopify/Product/123` |
| Numeric ID extracted from GID | `id` | e.g. `"123"` |
| `title` | `title` | — |
| `descriptionHtml` | `description` | HTML string |
| `status` | `status` | `ACTIVE`→`active`, `DRAFT`→`draft`, `ARCHIVED`→`archived` |
| `tags` | `tags` | Array of strings |
| `createdAt` | `createdAt` | ISO 8601 → `Date` |
| `updatedAt` | `updatedAt` | ISO 8601 → `Date` |
| `"shopify"` (constant) | `source` | — |

### Product Variant

| Shopify Field | Canonical Field | Notes |
|---------------|----------------|-------|
| `id` (GID) | `externalId` | Full GID |
| Numeric ID extracted from GID | `id` | — |
| `sku` | `sku` | — |
| `title` | `title` | — |
| `price` (decimal string) | `price` | Multiplied by 100 → integer cents (e.g. `"29.99"` → `2999`) |
| `compareAtPrice` (decimal string or null) | `compareAtPrice` | Same conversion; `undefined` if null |
| `weight` | `weight` | Grams |
| `inventoryQuantity` | `inventoryQuantity` | — |

### Order

| Shopify Field | Canonical Field | Notes |
|---------------|----------------|-------|
| `id` (GID) | `externalId` | Full GID, e.g. `gid://shopify/Order/789` |
| Numeric ID extracted from GID | `id` | — |
| `displayFulfillmentStatus` + `displayFinancialStatus` | `status` | See status mapping below |
| `email` | `customer.email` | — |
| `shippingAddress.firstName` | `customer.firstName` | — |
| `shippingAddress.lastName` | `customer.lastName` | — |
| `phone` | `customer.phone` | — |
| `totalPriceSet.shopMoney.amount` | `totalPrice` | Decimal string → integer cents |
| `totalPriceSet.shopMoney.currencyCode` | `currency` | ISO 4217 |
| `createdAt` | `createdAt` | ISO 8601 → `Date` |
| `updatedAt` | `updatedAt` | ISO 8601 → `Date` |
| `"shopify"` (constant) | `source` | — |

### Order Status Mapping

| `displayFulfillmentStatus` | `displayFinancialStatus` | Canonical `status` |
|---------------------------|--------------------------|-------------------|
| (any) | `REFUNDED` | `refunded` |
| (any) | `VOIDED` | `cancelled` |
| `FULFILLED` | (any) | `delivered` |
| `PARTIAL` or `IN_PROGRESS` | (any) | `shipped` |
| (any) | `PAID` or `PARTIALLY_PAID` | `confirmed` |
| (any) | `PENDING` | `pending` |
| (any) | (any) | `pending` (default) |

### Order Line Item

| Shopify Field | Canonical Field | Notes |
|---------------|----------------|-------|
| `id` (GID) | `externalId` | Full GID |
| Numeric ID extracted from GID | `id` | — |
| `variant.sku` | `sku` | Falls back to `""` if no variant |
| `title` | `title` | — |
| `quantity` | `quantity` | — |
| `originalUnitPriceSet.shopMoney.amount` | `unitPrice` | Decimal string → integer cents |
| `quantity * unitPrice` | `totalPrice` | Computed |
| Numeric ID from `variant.id` | `variantId` | `undefined` if no variant |

---

## Setup Instructions

### 1. Create a Custom App in Shopify

1. In your Shopify admin, go to **Settings → Apps and sales channels → Develop apps**.
2. Click **Create an app** and give it a name.
3. Under **Configuration**, click **Configure Admin API scopes** and enable all required scopes listed above.
4. Click **Save**.

### 2. Install the App and Get Credentials

1. Click **Install app**.
2. After installation, go to **API credentials**.
3. Copy the **Admin API access token** — this is your `SHOPIFY_ACCESS_TOKEN`.
4. Your `SHOPIFY_STORE` is the `{your-store}.myshopify.com` hostname (without `https://`).

### 3. Configure Environment Variables

```dotenv
SHOPIFY_STORE=your-store.myshopify.com
SHOPIFY_ACCESS_TOKEN=shpat_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
SHOPIFY_WEBHOOK_SECRET=your-webhook-secret   # Optional; required for webhook HMAC verification
```

### 4. Instantiate the Adapter

```typescript
import {ShopifyAdapter, loadShopifyConfig} from './src/adapters/shopify/index.js';

const config = loadShopifyConfig(); // reads from process.env
const adapter = new ShopifyAdapter(config);

const products = await adapter.listProducts();
```

---

## Known Limitations

- **`upsertProduct` only creates, never updates**: The current implementation uses the `productCreate` mutation. It does not check for an existing product with the same SKU or external ID and call `productUpdate`. A production-grade implementation would need to look up the product first and branch between create and update.

- **`getOrder` uses a filtered list query**: Shopify's Admin GraphQL API does not expose a direct `order(id:)` root query in the same way as `product(id:)`. The `getOrder` method works around this by calling `orders(query: "id:...")`, which may return an empty list if the order does not exist.

- **`getInventory` and `updateInventory` are stubs**: Full inventory management in Shopify requires querying `inventoryItems` and using `inventoryAdjustQuantity` with specific location IDs. These are not implemented in this starter.

- **Webhook delivery**: This adapter does not set up webhook subscriptions. Use the Shopify Admin API or Partner Dashboard to register webhooks pointing to your `/webhooks/shopify/*` endpoints.

- **API version**: Hardcoded to `2024-01`. Upgrade by changing `apiVersion` in the config or passing a custom `ShopifyConfig`.
