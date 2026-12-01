# ADR-003: Prisma 5 with PostgreSQL 15

**Date**: 2026-12-01
**Status**: Accepted

## Context

All integrations share a single database for products, orders, inventory, sync events, and webhook events. We need typed query building, schema-managed migrations, and idempotency enforcement at the database level. The project uses Yarn Berry (PnP), which requires explicit nodeLinker configuration for native module compatibility.

## Decision

Use **Prisma 5** as the ORM with **PostgreSQL 15** as the database engine.

- Schema in `prisma/schema.prisma`; migrations auto-generated with `prisma migrate dev`
- `@@unique([externalId, source])` on all integration entities enforces idempotency at the DB level — duplicate upserts are safe
- Yarn Berry requires `nodeLinker: node-modules` in `.yarnrc.yml` for Prisma's native query engine binary
- In development, PostgreSQL runs as a Docker Compose service
- In production, `DATABASE_URL` points to a managed database; no containerized PostgreSQL assumed

## Consequences

- Schema changes require a migration file — no ad-hoc `ALTER TABLE` in production
- Prisma Client is regenerated on `yarn install` and after schema changes via `prisma generate`
- Integration tests use a separate `DATABASE_URL_TEST` database (can be a Docker Compose service or testcontainers)
- The unique constraint means the application does not need to do a `SELECT` before every `INSERT` to avoid duplicates
