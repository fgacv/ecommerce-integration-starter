# filemap.md — Directory navigation index

Update this file whenever you add, move, or remove directories or significant files.

## Root
```
/
├── src/              # All application source code
├── prisma/           # Prisma schema and migrations
├── tests/            # Integration and e2e test suites
├── docs/             # Architecture docs, ADRs, operational guides
├── docker-compose.yml        # Local dev: PostgreSQL + Redis
├── docker-compose.test.yml   # Test environment services
├── Dockerfile                # Production image
├── .env.example              # Required env vars with descriptions
├── CLAUDE.md                 # Build/test/run commands and conventions (this project)
├── filemap.md                # This file
├── TASKS.md                  # Task tracking
├── CHANGELOG.md              # Keep a Changelog
└── LICENSE                   # MIT
```

## src/
```
src/
├── config/
│   ├── env.ts          # Env validation with zod; single source of truth for all process.env
│   └── container.ts    # Dependency injection container
├── domain/
│   ├── entities/       # Canonical ecommerce types (Product, Order, Inventory, etc.)
│   ├── errors/         # Domain error classes
│   ├── ports/          # Repository and adapter interfaces (TypeScript interfaces only)
│   └── rules/          # Pure domain logic and validators
├── adapters/
│   ├── shopify/        # Shopify Admin GraphQL adapter
│   ├── woocommerce/    # WooCommerce REST v3 adapter
│   └── mock-erp/       # In-memory mock ERP for demos and tests
├── api/
│   ├── server.ts       # Fastify server factory
│   ├── routes/         # Route registrations per domain area
│   ├── handlers/       # Request handlers (thin; delegate to use-cases)
│   ├── middleware/      # Auth, rate-limit, error handler, correlation-id
│   └── schemas/        # JSON Schema / Zod schemas for request validation
├── repositories/
│   ├── prisma/         # Prisma-backed implementations of domain ports
│   └── redis/          # Redis-backed stores (idempotency keys, job state)
├── workers/
│   ├── queues.ts       # BullMQ queue definitions
│   ├── processors/     # Job processor functions (one per job type)
│   └── scheduler.ts    # Worker runner; starts all processors
├── workflows/
│   ├── sync-orders.ts
│   ├── sync-inventory.ts
│   └── sync-products.ts
└── index.ts            # Entry point: starts API + workers
```

## prisma/
```
prisma/
├── schema.prisma       # Prisma data model
└── migrations/         # Auto-generated migration SQL files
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
│   ├── ADR-001-hexagonal-architecture.md
│   ├── ADR-002-fastify-over-express.md
│   ├── ADR-003-bullmq-async-workers.md
│   └── ADR-004-prisma-postgres.md
├── integrations/
│   ├── shopify.md      # Required scopes, webhook topics, mapping table
│   └── woocommerce.md  # Auth setup, endpoint reference, mapping table
└── operations.md       # Local setup, deployment notes, runbook
```
