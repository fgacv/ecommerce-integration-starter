# CLAUDE.md

Stack: Node 20, TypeScript 5.5, Yarn Berry (v4), Fastify 4, Prisma 5, PostgreSQL 15, BullMQ 5, Redis 7, Vitest 1.

## Commands
- `yarn dev` — start API in watch mode (requires Docker services running)
- `yarn test` — unit + integration tests
- `yarn test:unit` — unit tests only (no DB/Redis needed)
- `yarn lint` — ESLint + tsc --noEmit
- `yarn build` — tsc → dist/
- `docker compose up -d` — start PostgreSQL 15 + Redis 7

## Non-obvious conventions
- **Hexagonal arch**: `src/domain/` has zero Node/library imports. Adapters and infra import domain, never the reverse.
- **Env**: all access via `src/config/env.ts`; never read `process.env` directly elsewhere.
- **Ports**: repository interfaces in `src/domain/ports/`; implementations in `src/repositories/`.
- **Webhooks**: always verify HMAC signature before touching payload.
- **Idempotency**: BullMQ jobs carry an `externalId`; use it as deduplication key in repos.
- **Mocking**: unit tests use `vitest` + `msw`; integration tests use a real PostgreSQL container (via `testcontainers` or docker compose) with a separate test database.
- **Commits**: in Spanish, Conventional Commits (`feat`, `fix`, `chore`, `test`, `docs`).
- **Google TS Style Guide** applies throughout: https://google.github.io/styleguide/tsguide.html

## Pointers
- Architecture & decisions: `docs/SPEC.md`
- Task list with briefs: `docs/PLAN.md`
- Directory index: `filemap.md`
