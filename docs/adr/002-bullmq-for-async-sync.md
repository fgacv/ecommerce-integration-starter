# ADR-002: BullMQ for Asynchronous Job Processing

**Date**: 2026-12-01
**Status**: Accepted

## Context

Webhook payloads arrive at unpredictable rates and must be acknowledged quickly (Shopify requires a response within 5 seconds). Sync operations against external APIs can take seconds to minutes and may fail transiently. We need durable job queues with retry, dead-letter, and observability.

## Decision

Use **BullMQ 5** backed by **Redis 7** for all async job processing.

- Queues: `sync-products`, `sync-orders`, `sync-inventory`, `replay-failed`
- Each job carries an `externalId` used as the deduplication key in repositories
- Retry policy: 3 attempts with exponential backoff (base 1 s, factor 2)
- Failed jobs after all retries move to the dead-letter queue for manual inspection
- Workers start in a separate process (`src/worker.ts`) for independent scaling

## Consequences

- Redis is a required runtime dependency (dev: Docker Compose service)
- BullMQ's Bull Board UI can be mounted for queue observability
- Webhook handlers return 200 immediately after enqueueing; processing errors surface through the job's failure state, not HTTP
- `externalId` must be stable and consistent across retry attempts to avoid duplicate processing
