# filemap.md — Directory navigation index

Update this file whenever you add, move, or remove directories or significant files.

## Root
```
/
├── src/              # All application source code
├── prisma/           # Prisma schema and migrations
├── tests/            # Integration and e2e test suites
├── docs/             # Architecture docs, ADRs, operational guides
├── dist/             # Compiled output (tsc → dist/)
├── docker-compose.yml        # Local dev: PostgreSQL 15 + Redis 7
├── docker-compose.test.yml   # Test environment services (postgres:5433, redis:6380)
├── Dockerfile                # Multi-stage production image (builder + node:20-alpine)
├── .gitlab-ci.yml            # CI/CD pipeline: quality, test, build, validate stages
├── .env.example              # Required env vars with descriptions
├── .dockerignore             # Docker build exclusions
├── .prettierrc               # Prettier config
├── .yarnrc.yml               # Yarn Berry config (nodeLinker: node-modules)
├── eslint.config.mjs         # ESLint flat config (ESLint 9+)
├── vitest.config.ts          # Vitest test runner config
├── CLAUDE.md                 # Build/test/run commands and conventions (this project)
├── README.md                 # Project overview, quickstart, architecture diagram
├── CONTRIBUTING.md           # Local setup, commit conventions, MR workflow
├── SECURITY.md               # Vulnerability reporting and security considerations
├── filemap.md                # This file
├── TASKS.md                  # Task tracking
├── CHANGELOG.md              # Keep a Changelog
├── demo.ts                   # End-to-end demo script (no credentials needed)
└── LICENSE                   # MIT
```

## src/
```
src/
├── config/
│   ├── env.ts          # Env validation with zod; single source of truth for all process.env
│   ├── container.ts    # Dependency injection container
│   └── prisma.ts       # Prisma client singleton
├── domain/
│   ├── entities/       # Canonical ecommerce types (Product, Order, Inventory, etc.)
│   ├── errors/         # Domain error classes
│   ├── ports/          # Repository and adapter interfaces (TypeScript interfaces only)
│   └── rules/          # Pure domain logic and validators
├── adapters/
│   ├── shopify/        # Shopify Admin GraphQL adapter (v2024-01)
│   ├── woocommerce/    # WooCommerce REST v3 adapter with OAuth 1.0a
│   ├── mock-erp/       # In-memory mock ERP for demos and tests
│   └── mock-ecommerce/ # In-memory mock ecommerce adapter for demos and tests
├── api/
│   ├── server.ts       # Fastify server factory
│   ├── routes/         # Route registrations per domain area
│   ├── handlers/       # Request handlers (thin; delegate to use-cases)
│   └── middleware/     # Auth, rate-limit, error handler, correlation-id
├── repositories/
│   └── prisma/         # Prisma-backed implementations of domain ports
├── workers/
│   ├── queues.ts       # BullMQ queue definitions (sync-products, sync-orders, sync-inventory, replay-failed)
│   ├── processors/     # Job processor functions (one per job type)
│   └── scheduler.ts    # Worker runner; starts all processors
├── workflows/
│   ├── sync-orders.ts
│   ├── sync-inventory.ts
│   └── sync-products.ts
├── worker.ts           # Worker entry point (separate process for BullMQ workers)
└── index.ts            # Entry point: starts API + workers
```

## prisma/
```
prisma/
└── schema.prisma       # Prisma data model (migrations run via yarn db:migrate)
```

## tests/
```
tests/
├── unit/               # Pure unit tests (no I/O)
├── integration/        # Tests against real PostgreSQL/Redis (testcontainers or compose)
└── fixtures/           # Shared test data factories
```

## docs/
```
docs/
├── SPEC.md             # Architecture, data model, integration contracts
├── PLAN.md             # Ordered task list with briefs
├── adr/                # Architecture Decision Records
│   ├── 001-hexagonal-architecture.md   # Decision: hexagonal (ports & adapters) architecture
│   ├── 002-bullmq-for-async-sync.md    # Decision: BullMQ + Redis for async processing
│   ├── 003-prisma-postgresql.md        # Decision: Prisma 5 with PostgreSQL 15
│   └── 004-hmac-webhook-verification.md # Decision: HMAC-SHA256 timingSafeEqual for webhooks
├── integrations/
│   ├── shopify.md      # Required scopes, webhook topics, mapping table
│   └── woocommerce.md  # Auth setup, endpoint reference, mapping table
└── operations.md       # Local setup, deployment notes, runbook
```
