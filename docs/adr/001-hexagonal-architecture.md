# ADR-001: Hexagonal Architecture (Ports & Adapters)

**Date**: 2026-12-01
**Status**: Accepted

## Context

The starter must support multiple ecommerce platforms (Shopify, WooCommerce) and multiple ERP backends. Business logic should not leak into adapter code, and swapping an integration should not require touching the domain layer. Standard layered architecture tends to couple domain logic to framework/library details over time.

## Decision

Adopt hexagonal architecture (Ports & Adapters). The domain layer (`src/domain/`) defines:

- **Entities**: canonical ecommerce types (Product, Order, Inventory, SyncEvent, WebhookEvent)
- **Ports**: TypeScript interfaces for repositories and adapters (`src/domain/ports/`)
- **Rules**: pure functions and validators with zero side effects

All adapters, repositories, and framework code import from `src/domain/`. The domain never imports from adapters, infrastructure, or Node built-ins.

This constraint is enforced by convention and verified in code review. ESLint path rules may be added in future to automate enforcement.

## Consequences

- `src/domain/` has zero Node/library imports — `yarn build` would fail on a violation
- New ecommerce adapters only need to implement `EcommerceAdapter` from `src/domain/ports/adapters.ts`
- Unit tests for domain logic run without any I/O setup
- Developers must learn to push orchestration logic into `src/workflows/` rather than into adapters or route handlers
