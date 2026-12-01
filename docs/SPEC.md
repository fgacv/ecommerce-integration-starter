# SPEC.md — Ecommerce Integration Starter

## Goals
1. Provide a production-quality Node.js/TypeScript starter for integrating ecommerce platforms (Shopify, WooCommerce) with an ERP or backend system.
2. Demonstrate best practices: hexagonal architecture, typed domain model, async job processing, secure webhook ingestion.
3. Enable credential-free local demonstration via a mock ERP adapter and synthetic datasets.

## Non-goals
- Not a hosted SaaS product; no multi-tenant auth or billing.
- No React/frontend.
- No production deployment automation (CI builds and validates; deploy is out of scope).
- No real payment processing.

## Stack with versions
| Layer | Technology | Version |
|-------|-----------|---------|
| Runtime | Node.js | 20 LTS |
| Language | TypeScript | 5.5 |
| Package manager | Yarn Berry | 4.x |
| HTTP framework | Fastify | 4.x |
| ORM | Prisma | 5.x |
| Database | PostgreSQL | 15 |
| Queue | BullMQ | 5.x |
| Cache/broker | Redis | 7 |
| Test runner | Vitest | 1.x |
| HTTP mocking | msw | 2.x |
| Env validation | Zod | 3.x |
| Linting | ESLint + typescript-eslint | latest |
| Formatting | Prettier | latest |

## Architecture

Hexagonal (ports and adapters). Three concentric layers:

### Domain (innermost)
- Pure TypeScript; zero Node/library imports.
- Defines canonical entities: `Product`, `ProductVariant`, `Order`, `OrderLineItem`, `Inventory`, `Customer`, `SyncEvent`, `WebhookEvent`.
- Defines port interfaces: `ProductRepository`, `OrderRepository`, `InventoryRepository`, `SyncEventRepository`, `WebhookEventRepository`, `ErpAdapter`, `EcommerceAdapter`.
- Defines domain errors: `NotFoundError`, `ConflictError`, `ValidationError`, `AdapterError`.
- Contains pure domain rules: status transitions, SKU validation, idempotency checks.

### Application (middle)
- Use-case orchestrators living in `src/workflows/`.
- Depends only on domain interfaces; never on concrete implementations.

### Infrastructure (outermost)
- `src/adapters/` — Shopify, WooCommerce, mock ERP implementations of `EcommerceAdapter`/`ErpAdapter`.
- `src/repositories/` — Prisma implementations of repository ports.
- `src/api/` — Fastify server, routes, handlers.
- `src/workers/` — BullMQ processors.
- `src/config/` — env validation and DI container.

## Data model (Prisma)

```
Product         { id, externalId (source+id), sku, title, status, createdAt, updatedAt }
ProductVariant  { id, productId, sku, price, compareAtPrice, weight }
Order           { id, externalId, source, status, customer(json), lineItems(json), totalPrice, currency, createdAt }
Inventory       { id, variantId, quantity, warehouseId, updatedAt }
SyncEvent       { id, entityType, entityId, action, source, status, error, payload(json), createdAt }
WebhookEvent    { id, source, topic, externalId, payload(json), status, processedAt, createdAt }
```

## External integrations

### Shopify
- **API**: Admin GraphQL API v2024-01
- **Auth**: Custom App API keys (access token in header)
- **Required scopes**: `read_products`, `write_products`, `read_orders`, `write_inventory`
- **Webhooks**: HMAC-SHA256, secret from env `SHOPIFY_WEBHOOK_SECRET`

### WooCommerce
- **API**: REST API v3 (`/wp-json/wc/v3/`)
- **Auth**: OAuth 1.0a consumer key/secret
- **Webhooks**: HMAC-SHA256, secret from env `WC_WEBHOOK_SECRET`

### Mock ERP
- In-memory adapter; no external credentials needed.
- Implements full `ErpAdapter` interface.
- Seeded with synthetic products, orders and inventory from `src/adapters/mock-erp/seed.ts`.

## Key workflows

### Order sync (ERP → ecommerce)
1. Worker picks up `sync:order` job.
2. Fetches order from ERP adapter.
3. Maps to canonical `Order`.
4. Upserts via `OrderRepository`.
5. Pushes to ecommerce adapter if not already present.
6. Records `SyncEvent`.

### Webhook ingestion
1. POST to `/webhooks/{source}`.
2. Verify HMAC signature.
3. Parse and normalize payload to canonical entity.
4. Persist `WebhookEvent` with idempotency check (`externalId` dedup).
5. Enqueue `sync:*` job.

## Definition of done (MVP)
- All 15 tasks complete with passing tests.
- `yarn test` exits 0.
- `docker compose up && yarn dev` starts without errors.
- `yarn dev` with mock ERP runs the full order/product/inventory sync demo with zero real credentials.
- OpenAPI schema accessible at `GET /docs`.
- `README.md` documents setup in under 5 minutes.
