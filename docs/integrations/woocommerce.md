# WooCommerce Integration

## Prerequisites

- WooCommerce 3.5+ with the REST API enabled.
- In WordPress admin: **WooCommerce → Settings → Advanced → REST API**.
- Generate an API key with **Read/Write** permissions.
- HTTPS is required for production use. OAuth 1.0a over plain HTTP is insecure.

## Authentication

The adapter uses **OAuth 1.0a with HMAC-SHA256** signing. Each request includes
an `Authorization: OAuth ...` header with the following fields:

| Field | Description |
|---|---|
| `oauth_consumer_key` | Your WooCommerce Consumer Key |
| `oauth_nonce` | Random 32-hex-character string, unique per request |
| `oauth_signature_method` | Always `HMAC-SHA256` |
| `oauth_timestamp` | Unix timestamp (seconds) |
| `oauth_version` | Always `1.0` |
| `oauth_signature` | HMAC-SHA256 of the base string, base64-encoded |

The signing key is `{url_encoded_consumer_secret}&` (no token secret for
two-legged OAuth).

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `WC_URL` | Yes | Full base URL of the WordPress site, e.g. `https://store.example.com` |
| `WC_CONSUMER_KEY` | Yes | Consumer Key generated in WooCommerce admin (starts with `ck_`) |
| `WC_CONSUMER_SECRET` | Yes | Consumer Secret generated in WooCommerce admin (starts with `cs_`) |
| `WC_WEBHOOK_SECRET` | No | Shared secret for validating incoming webhook payloads |

## Field Mapping

### Product

| WooCommerce field | Canonical field | Notes |
|---|---|---|
| `id` | `id`, `externalId` | Stringified numeric ID |
| `name` | `title` | — |
| `sku` | `sku` | Falls back to `woo-{id}` if empty |
| `description` | `description` | Falls back to `short_description` |
| `status` | `status` | See status mapping below |
| `tags[].name` | `tags` | Array of tag name strings |
| `price` / `regular_price` | `variants[0].price` | Decimal string → integer minor units (cents) |
| `regular_price` | `variants[0].compareAtPrice` | Only set when `sale_price` is non-empty |
| `variations[]` | `variants[]` | Fetched separately via `/products/{id}/variations` |

### Product Variation

| WooCommerce field | Canonical field | Notes |
|---|---|---|
| `id` | `variants[].id` | — |
| `sku` | `variants[].sku` | Falls back to `woo-var-{id}` |
| `attributes[].option` | `variants[].title` | Joined with ` / ` |
| `price` | `variants[].price` | Minor units |
| `regular_price` | `variants[].compareAtPrice` | Only when `sale_price` non-empty |
| `weight` | `variants[].weight` | Kilograms string → grams (×1000, rounded) |
| `stock_quantity` | `variants[].inventoryQuantity` | `null` maps to `0` |

### Order

| WooCommerce field | Canonical field | Notes |
|---|---|---|
| `id` | `id`, `externalId` | Stringified numeric ID |
| `status` | `status` | See status mapping below |
| `currency` | `currency` | ISO 4217 code |
| `total` | `totalPrice` | Decimal string → integer minor units |
| `billing.email` | `customer.email` | — |
| `billing.first_name` | `customer.firstName` | — |
| `billing.last_name` | `customer.lastName` | — |
| `billing.phone` | `customer.phone` | Omitted if empty string |
| `line_items[].id` | `lineItems[].id` | — |
| `line_items[].sku` | `lineItems[].sku` | — |
| `line_items[].name` | `lineItems[].title` | — |
| `line_items[].quantity` | `lineItems[].quantity` | — |
| `line_items[].price` | `lineItems[].unitPrice` | Minor units |
| `line_items[].total` | `lineItems[].totalPrice` | Minor units |
| `line_items[].variation_id` or `.product_id` | `lineItems[].variantId` | Variation ID preferred |
| `date_created` | `createdAt` | ISO 8601 string → Date |
| `date_modified` | `updatedAt` | ISO 8601 string → Date |

## Status Mapping

### Product Status

| WooCommerce | Canonical |
|---|---|
| `publish` | `active` |
| `draft` | `draft` |
| `private`, `trash`, other | `archived` |

### Order Status

| WooCommerce | Canonical |
|---|---|
| `pending` | `pending` |
| `processing` | `processing` |
| `on-hold` | `pending` |
| `completed` | `delivered` |
| `cancelled` | `cancelled` |
| `refunded` | `cancelled` |
| `failed` | `cancelled` |

## Pagination

Both `listProducts` and `listOrders` paginate automatically. Each request fetches
up to 100 records (the WooCommerce REST API maximum for `per_page`). Requests
continue until a page returns fewer records than the page size.

Products that have variations trigger an additional `GET /products/{id}/variations`
request per product.

## Known Limitations

- **`upsertProduct`** and **`upsertOrder`** are simplified stubs. The current
  implementation returns the input entity with `source: 'woocommerce'` set,
  without making an API call. A full implementation would POST to
  `/products` or `/orders` and handle conflicts with a GET-then-PUT pattern.
- **`updateInventory`** is a no-op stub. A full implementation would update
  `stock_quantity` on the relevant variation via
  `PUT /products/{id}/variations/{variation_id}`.
- **`getInventory`** always returns an empty array. A full implementation
  would search variations by SKU.
- Product `createdAt` and `updatedAt` are set to `new Date()` (import time)
  because the WooCommerce product endpoint does not expose `date_created` in
  the current response shape. Add `date_created` / `date_modified` to
  `WooProductResponse` and use them when available.
