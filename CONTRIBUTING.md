# Contributing

## Prerequisites

- Node.js 20
- Docker and Docker Compose
- Yarn Berry v4 (`corepack enable && corepack prepare yarn@stable --activate`)

## Local setup

```bash
git clone https://github.com/fgacv/ecommerce-integration-starter.git
cd ecommerce-integration-starter
yarn install
cp .env.example .env        # fill in your credentials
docker compose up -d        # starts PostgreSQL 15 + Redis 7
yarn db:migrate             # run Prisma migrations
yarn dev                    # start API in watch mode
```

## Running tests

```bash
yarn test:unit   # unit tests only — no DB or Redis needed (211 tests)
yarn test        # unit + integration (requires Docker services)
yarn lint        # ESLint + tsc --noEmit
```

## Creating a feature branch

```bash
git checkout -b feature/my-feature   # or bugfix/my-fix
```

Branches must follow the `feature/*` or `bugfix/*` pattern. Never commit directly to `main`.

## Commit conventions

Commits must be written **in Spanish** and follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat(shopify): agregar soporte para variantes de producto
fix(webhook): corregir verificación HMAC en WooCommerce
chore(deps): actualizar Prisma a 5.x
test(workers): agregar tests para retry con backoff exponencial
docs(adr): agregar ADR sobre BullMQ
```

Types: `feat`, `fix`, `chore`, `test`, `docs`, `refactor`, `perf`.

## Submitting a merge request

1. Push your branch and open an MR against `main`
2. Ensure `yarn lint` and `yarn test:unit` both exit 0 locally
3. Fill in the MR description with what changed and why
4. Request a review — do not merge your own MR

## Code style

- Google TypeScript Style Guide applies throughout
- All env access through `src/config/env.ts` — never `process.env` directly
- Domain layer (`src/domain/`) must have zero Node/library imports
- New features must include unit tests from the start
