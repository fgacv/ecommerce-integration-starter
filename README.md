# Ecommerce Integration Starter

> Production-ready Node.js/TypeScript starter for integrating Shopify and WooCommerce with any ERP backend.

## Features

- Shopify Admin GraphQL API v2024-01 with rate-limit retry and pagination
- WooCommerce REST API v3 with OAuth 1.0a HMAC-SHA256 authentication
- Hexagonal architecture — `src/domain/` has zero Node/library imports
- BullMQ async processing with retry (3 attempts, exponential backoff) and dead-letter queues
- Webhook ingestion with HMAC-SHA256 verification and idempotent deduplication
- PostgreSQL 15 + Prisma 5 persistence with `@@unique([externalId, source])` idempotency
- Rate limiting (100 req/min per IP), structured logging with sensitive-field redaction
- Admin endpoints protected with timingSafeEqual Bearer token auth
- GitLab CI/CD pipeline with Docker build, smoke test, and Registry cleanup

## Architecture

```mermaid
graph TD
    subgraph "External"
        S[Shopify]
        W[WooCommerce]
        E[ERP System]
    end

    subgraph "API Layer"
        R[Fastify Routes]
        WH[Webhook Handlers]
        SYNC[Sync Endpoints]
    end

    subgraph "Domain"
        D[Entities & Ports]
        WF[Workflows]
    end

    subgraph "Infrastructure"
        PA[Prisma Repositories]
        SA[Shopify Adapter]
        WA[WooCommerce Adapter]
        EA[ERP Adapter]
        Q[BullMQ Queues]
    end

    subgraph "Storage"
        PG[(PostgreSQL)]
        RD[(Redis)]
    end

    S -->|webhooks| WH
    W -->|webhooks| WH
    WH --> Q
    SYNC --> Q
    Q --> WF
    WF --> D
    WF --> SA
    WF --> WA
    WF --> EA
    D --> PA
    PA --> PG
    Q --> RD
    SA -->|GraphQL| S
    WA -->|REST| W
```

## Quick Start (5 minutes)

**Prerequisites**: Node 20, Docker, Yarn Berry (v4)

**1. Clone and install**

```bash
git clone git@gitlab.com:felipe28/ecommerce-integration-starter.git
cd ecommerce-integration-starter
yarn install
```

**2. Configure environment**

```bash
cp .env.example .env
# Edit .env with your credentials
```

**3. Start services**

```bash
docker compose up -d
```

**4. Run migrations and start**

```bash
yarn db:migrate
yarn dev
```

**5. Verify**

```bash
curl http://localhost:3000/health
# → {"status":"ok"}
```

## Running the demo (no credentials needed)

The demo uses in-memory mock adapters — no Shopify or WooCommerce credentials required.

```bash
yarn tsx demo.ts
```

## Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Node.js 20 |
| Language | TypeScript 5.5 |
| HTTP | Fastify 5 |
| ORM | Prisma 5 |
| Database | PostgreSQL 15 |
| Queue | BullMQ 5 + Redis 7 |
| Testing | Vitest 1 + msw 3 |
| Package manager | Yarn Berry v4 |

## Project Structure

The project follows a hexagonal (ports & adapters) architecture. See [`docs/SPEC.md`](docs/SPEC.md) for the full architecture specification and [`filemap.md`](filemap.md) for the directory index.

```
src/
├── config/        # Env validation (Zod) and DI container
├── domain/        # Entities, ports, errors, rules — zero library imports
├── adapters/      # Shopify, WooCommerce, mock-ERP implementations
├── api/           # Fastify server, routes, handlers, middleware
├── repositories/  # Prisma and Redis implementations of domain ports
├── workers/       # BullMQ queue definitions and job processors
└── workflows/     # Sync orchestration (products, orders, inventory)
```

## Documentation

- [Architecture spec](docs/SPEC.md)
- [Operations guide](docs/operations.md)
- [Shopify integration](docs/integrations/shopify.md)
- [WooCommerce integration](docs/integrations/woocommerce.md)
- [ADR-001: Hexagonal architecture](docs/adr/001-hexagonal-architecture.md)
- [ADR-002: BullMQ for async sync](docs/adr/002-bullmq-for-async-sync.md)
- [ADR-003: Prisma + PostgreSQL](docs/adr/003-prisma-postgresql.md)
- [ADR-004: HMAC webhook verification](docs/adr/004-hmac-webhook-verification.md)
- [Contributing](CONTRIBUTING.md)
- [Security](SECURITY.md)

## License

MIT
