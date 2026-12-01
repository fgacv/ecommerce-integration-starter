# PLAN.md — Implementation Plan

## Task dependency graph

```
TASK-01
├── TASK-02
│   ├── TASK-03
│   │   ├── TASK-06 ──┐
│   │   ├── TASK-07 ──┤
│   │   └── TASK-09   │
│   └── TASK-05       │
├── TASK-04 ──────────┤
│   └── TASK-08 ◄─────┘
│       └── TASK-10
│           └── TASK-11
└── TASK-12
TASK-10, TASK-11 → TASK-13, TASK-14 → TASK-15
```

---

## TASK-01 — Project foundation
**Tier**: Light  
**Dependencies**: none

Initialize the TypeScript/Yarn workspace. Set up tooling. Create directory skeleton.

**Deliverables:**
- `package.json` with all dev dependencies (TypeScript, ESLint, Prettier, Vitest, ts-node)
- `tsconfig.json` with strict mode
- `.eslintrc.cjs` following Google TS Style
- `.prettierrc`
- `yarn.lock`
- `src/` skeleton directories as described in `filemap.md`
- `src/index.ts` placeholder
- `.env.example` with every env var documented
- `.gitignore` (node, Yarn, OS, .env)
- `LICENSE` (MIT, author: Felipe Gac)
- `TASKS.md` and `CHANGELOG.md` stubs

**Verification:** `yarn lint` and `yarn build` exit 0 on an empty src with just the placeholder.

---

## TASK-02 — Domain model and integration contracts
**Tier**: Careful  
**Dependencies**: TASK-01

Define all canonical entities, port interfaces, and domain errors in `src/domain/`. Zero library imports.

**Deliverables:**
- `src/domain/entities/` — `Product`, `ProductVariant`, `Order`, `OrderLineItem`, `Inventory`, `Customer`, `SyncEvent`, `WebhookEvent` as TypeScript interfaces/types with JSDoc.
- `src/domain/ports/` — `ProductRepository`, `OrderRepository`, `InventoryRepository`, `SyncEventRepository`, `WebhookEventRepository`, `ErpAdapter`, `EcommerceAdapter` interfaces.
- `src/domain/errors/` — `NotFoundError`, `ConflictError`, `ValidationError`, `AdapterError` classes with typed `code` field.
- `src/domain/rules/` — `validateSku()`, `isValidOrderStatus()`, `assertValidTransition()` pure functions.
- Unit tests in `tests/unit/domain/` covering all rules and error types.

**Verification:** `yarn test:unit` exits 0.

---

## TASK-03 — Persistence layer
**Tier**: Careful  
**Dependencies**: TASK-02

Configure Prisma with PostgreSQL. Implement all repository interfaces.

**Deliverables:**
- `prisma/schema.prisma` — models matching `docs/SPEC.md` data model exactly.
- `prisma/migrations/` — initial migration.
- `src/repositories/prisma/` — `PrismaProductRepository`, `PrismaOrderRepository`, `PrismaInventoryRepository`, `PrismaSyncEventRepository`, `PrismaWebhookEventRepository` implementing domain ports.
- `src/config/prisma.ts` — singleton Prisma client.
- Tests in `tests/integration/repositories/` covering upsert, uniqueness constraints, and not-found cases. Use a dedicated test DB (env `DATABASE_URL_TEST`).

**Verification:** `yarn test` with PostgreSQL running exits 0 (integration tests use `DATABASE_URL_TEST`).

---

## TASK-04 — HTTP API foundation
**Tier**: Medium  
**Dependencies**: TASK-01 (can consume domain types from TASK-02 if available)

Configure Fastify server with DI, health endpoints, error handling, and OpenAPI.

**Deliverables:**
- `src/api/server.ts` — Fastify factory function; never starts itself.
- `src/config/container.ts` — simple DI container wiring repos and adapters.
- `src/config/env.ts` — Zod-validated env schema; throws on startup if invalid.
- `src/api/routes/health.ts` — `GET /health` (liveness) and `GET /ready` (readiness checks DB + Redis).
- `src/api/middleware/error-handler.ts` — maps domain errors to HTTP status codes.
- `src/api/middleware/correlation-id.ts` — sets `X-Correlation-Id` header.
- OpenAPI/Swagger at `GET /docs` via `@fastify/swagger`.
- `src/index.ts` — wires server and starts on `PORT`.
- Tests in `tests/integration/api/` covering health endpoints and error mapping.

**Verification:** `yarn test` exits 0; `curl localhost:3000/health` returns `{"status":"ok"}`.

---

## TASK-05 — Mock ERP and demonstration adapters
**Tier**: Medium  
**Dependencies**: TASK-02, TASK-03

Build the in-memory mock ERP and a minimal simulated ecommerce adapter for demos.

**Deliverables:**
- `src/adapters/mock-erp/MockErpAdapter.ts` — implements `ErpAdapter`; stores state in memory.
- `src/adapters/mock-erp/seed.ts` — 10 products, 20 orders, inventory for each variant.
- `src/adapters/mock-ecommerce/MockEcommerceAdapter.ts` — implements `EcommerceAdapter`; records upserts for assertion.
- Contract tests in `tests/unit/adapters/` verifying both adapters fully satisfy their port interfaces.
- `demo.ts` script at root that runs a full sync cycle (product + order + inventory) with zero real credentials and prints a summary table.

**Verification:** `yarn test:unit` exits 0; `ts-node demo.ts` prints sync summary without errors.

---

## TASK-06 — Shopify integration
**Tier**: Careful  
**Dependencies**: TASK-02, TASK-03, TASK-04

Implement the Shopify Admin GraphQL adapter with full entity mapping.

**Deliverables:**
- `src/adapters/shopify/ShopifyAdapter.ts` — implements `EcommerceAdapter`.
- GraphQL queries/mutations in `src/adapters/shopify/queries/`.
- `src/adapters/shopify/mappers.ts` — Shopify → canonical and reverse.
- `src/adapters/shopify/config.ts` — reads `SHOPIFY_STORE`, `SHOPIFY_ACCESS_TOKEN`.
- Error handling: rate-limit retry (exponential backoff), GraphQL errors mapped to `AdapterError`.
- `docs/integrations/shopify.md` — required scopes, webhook topics, field mapping table.
- Tests in `tests/unit/adapters/shopify/` using `msw` to mock Shopify GraphQL responses.

**Verification:** `yarn test:unit` exits 0.

---

## TASK-07 — WooCommerce integration
**Tier**: Careful  
**Dependencies**: TASK-02, TASK-03, TASK-04

Implement the WooCommerce REST v3 adapter.

**Deliverables:**
- `src/adapters/woocommerce/WooCommerceAdapter.ts` — implements `EcommerceAdapter`.
- `src/adapters/woocommerce/mappers.ts` — WooCommerce → canonical and reverse.
- `src/adapters/woocommerce/config.ts` — reads `WC_URL`, `WC_CONSUMER_KEY`, `WC_CONSUMER_SECRET`.
- Pagination handling for list endpoints.
- `docs/integrations/woocommerce.md` — setup guide, field mapping.
- Tests in `tests/unit/adapters/woocommerce/` using `msw`.

**Verification:** `yarn test:unit` exits 0.

---

## TASK-08 — Webhook ingestion and security
**Tier**: Careful  
**Dependencies**: TASK-04, TASK-06, TASK-07

Secure webhook endpoints with HMAC verification, deduplication, and event persistence.

**Deliverables:**
- `src/api/routes/webhooks.ts` — `POST /webhooks/shopify` and `POST /webhooks/woocommerce`.
- `src/api/middleware/webhook-verify.ts` — HMAC-SHA256 verification per platform.
- `src/api/handlers/webhook-handler.ts` — parse, dedup by `externalId`, persist `WebhookEvent`, enqueue job.
- Idempotency: return 200 on duplicate; never double-process.
- Tests covering: valid signature accepted, invalid rejected (401), duplicate returns 200 without re-enqueue.

**Verification:** `yarn test` exits 0; security tests in `tests/integration/api/webhooks.test.ts`.

---

## TASK-09 — Asynchronous processing
**Tier**: Careful  
**Dependencies**: TASK-03, TASK-04

Configure BullMQ with Redis. Implement job processors with retry and failure tracking.

**Deliverables:**
- `src/workers/queues.ts` — queue definitions: `sync-products`, `sync-orders`, `sync-inventory`, `replay-failed`.
- `src/workers/processors/` — one processor per job type; each records `SyncEvent` on success/failure.
- Retry policy: 3 attempts, exponential backoff, dead-letter on final failure.
- `src/workers/scheduler.ts` — starts all workers; graceful shutdown on SIGTERM.
- `replay-failed` job: re-enqueues all `SyncEvent` records with `status=failed`.
- Tests in `tests/unit/workers/` with mocked queues and processors.

**Verification:** `yarn test:unit` exits 0.

---

## TASK-10 — Integration workflows
**Tier**: Careful  
**Dependencies**: TASK-06, TASK-07, TASK-08, TASK-09

Wire workflows that coordinate adapters, repos, and queue jobs end-to-end.

**Deliverables:**
- `src/workflows/sync-orders.ts` — full order sync use-case.
- `src/workflows/sync-inventory.ts` — inventory sync.
- `src/workflows/sync-products.ts` — product sync with variant mapping.
- `src/api/routes/sync.ts` — `POST /sync/{entity}` trigger endpoints (admin-auth required).
- Sync history queryable via `GET /sync/events`.
- End-to-end demo workflow using mock adapters: runs all three sync types and asserts `SyncEvent` rows.

**Verification:** `yarn test` exits 0; demo script exercises all three sync types.

---

## TASK-11 — Observability and operational security
**Tier**: Medium  
**Dependencies**: TASK-04, TASK-09

Add structured logging, correlation IDs, rate limiting, and sensitive data redaction.

**Deliverables:**
- `pino` logger wired into Fastify; structured JSON output.
- Correlation ID propagated through logger child context and job metadata.
- Rate limiting on public endpoints via `@fastify/rate-limit`.
- Admin endpoints (`/sync/*`, `/admin/*`) require `Authorization: Bearer <ADMIN_TOKEN>` header.
- Sensitive fields (`password`, `accessToken`, `secret`, `cardNumber`) redacted in log serializers.
- `docs/operations.md` — local setup, env vars reference, worker management.

**Verification:** `yarn test` exits 0; `curl /sync/orders` without auth → 401.

---

## TASK-12 — Containerization
**Tier**: Medium  
**Dependencies**: TASK-01 (best run after TASK-10 so full project is known)

Create production-oriented Docker image and compose for local dev.

**Deliverables:**
- `Dockerfile` — multi-stage: builder (tsc) + runtime (node:20-alpine, non-root user).
- `docker-compose.yml` — services: `api`, `worker`, `postgres`, `redis`; health checks on all.
- `docker-compose.test.yml` — PostgreSQL + Redis only for test runs.
- `.dockerignore`.
- Compose validates: `docker compose up && curl localhost:3000/health` returns 200.

**Verification:** `docker compose up --build` starts cleanly; health check passes.

---

## TASK-13 — CI/CD pipeline (GitLab CI)
**Tier**: Medium  
**Dependencies**: TASK-01 (can run after TASK-04 for meaningful coverage)

Configure `.gitlab-ci.yml` following the project's GitLab CI/CD standards.

**Deliverables:**
- `.gitlab-ci.yml` — stages: `security` (gitleaks, SAST), `quality` (lint, tsc), `test` (unit, integration with Docker services), `build` (Docker image to registry), `validate` (container scan).
- Container Registry cleanup: delete old tags after build, retain last 5. Configure `container_expiration_policy` via `glab api`.
- Caches: Yarn PnP cache between jobs.
- Runner tag: `friday` for all jobs.

**Verification:** Pipeline passes on push to `main`.

---

## TASK-14 — Documentation and repository presentation
**Tier**: Medium  
**Dependencies**: all implementation tasks

Professional README, architecture diagrams, ADRs, contribution guidelines.

**Deliverables:**
- `README.md` — project banner (SVG), badges, 5-minute quickstart, architecture diagram (Mermaid), integration guide links, demo instructions, contributing.
- `docs/adr/ADR-001` through `ADR-004` — Hexagonal arch, Fastify, BullMQ, Prisma decisions.
- `docs/integrations/shopify.md` and `woocommerce.md` enriched with examples.
- `CONTRIBUTING.md` — branch naming, commit style, PR checklist.
- `SECURITY.md` — vulnerability disclosure process.

**Verification:** All linked files exist; Mermaid diagram renders in GitLab.

---

## TASK-15 — Final integration and release-readiness audit
**Tier**: Heavy  
**Dependencies**: all tasks

Full test suite, demo walkthrough, architecture review, security scan, documentation check.

**Deliverables:**
- `yarn test` output — all tests pass, coverage ≥ 80% on domain + adapters.
- Demo script run log included in `docs/demo-output.txt`.
- `filemap.md` updated to reflect final file tree.
- `TASKS.md` all tasks marked complete.
- `CHANGELOG.md` up to date.
- Known limitations documented in `README.md`.
- No secrets in git history (gitleaks clean).

**Verification:** All acceptance criteria met; repo ready for public visibility.
