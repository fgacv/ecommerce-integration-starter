# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

## [Unreleased]

### Added

- Phase 0: Inicialización del repositorio Git, proyecto Plane EIS, estados del tablero (Review), y documentación base (SPEC.md, PLAN.md, CLAUDE.md, filemap.md, TASKS.md, CHANGELOG.md).
- TASK-01: Inicializado workspace TypeScript/Yarn con ESLint, Prettier, Vitest y estructura de directorios.
- TASK-02: Modelo de dominio canónico (Product, Order, Inventory, SyncEvent, WebhookEvent), interfaces de puertos (repositorios y adaptadores), errores de dominio tipados y reglas puras con tests unitarios.
- TASK-03: Capa de persistencia con Prisma 5 y PostgreSQL: esquema completo (Product, ProductVariant, Order, Inventory, SyncEvent, WebhookEvent), migración inicial con índices y restricciones de unicidad, cinco repositorios implementando los puertos del dominio, y tests de integración con skip graceful cuando DATABASE_URL_TEST no está configurado.
- TASK-04: Fundación HTTP con Fastify: servidor factory, validación de env con Zod, contenedor DI, endpoints /health y /ready, manejo de errores de dominio mapeados a HTTP status codes, plugin de Correlation ID (X-Correlation-Id), documentación OpenAPI/Swagger en GET /docs, tests unitarios para el error handler y tests de integración para los endpoints de salud.
- TASK-05: MockErpAdapter y MockEcommerceAdapter in-memory con seed de 10 productos y 20 órdenes; script demo.ts para sincronización sin credenciales reales.
- TASK-06: ShopifyAdapter implementando EcommerceAdapter con GraphQL API v2024-01, paginación, retry con backoff en rate-limit y documentación de integración.
- TASK-07: WooCommerceAdapter implementando EcommerceAdapter con REST API v3, OAuth 1.0a HMAC-SHA256, paginación automática y documentación de integración.
- TASK-08: Endpoints de webhook con verificación HMAC-SHA256 (Shopify y WooCommerce), deduplicación idempotente por externalId y persistencia de WebhookEvent.
- TASK-09: Workers asincrónicos con BullMQ 5: colas sync-products, sync-orders, sync-inventory y replay-failed; processors con SyncEvent tracking (processing → success/failed); retry policy de 3 intentos con backoff exponencial base 1s; graceful shutdown en SIGTERM/SIGINT; scheduler centralizado; tests unitarios con BullMQ mockeado.
- TASK-11: Observabilidad y seguridad operacional: `@fastify/rate-limit` (100 req/min por IP, deshabilitado en test), serializers de Pino con redacción de campos sensibles (`authorization`, `password`, `accessToken`, `secret`, `cardNumber`), 4 tests nuevos en `tests/unit/api/server.test.ts` y guía operacional `docs/operations.md`.
- TASK-10: Workflows de sincronización (syncProducts, syncOrders, syncInventory) coordinando ERP → repositorio → ecommerce; endpoints POST /sync/{products,orders,inventory} con admin auth Bearer (timingSafeEqual); GET /sync/events con paginación y filtro por status; processors actualizados para invocar los workflows; demo.ts actualizado con tabla de resultados de los tres tipos de sync vía workflows; 21 nuevos tests unitarios.
- TASK-12: Containerización multi-stage (Dockerfile builder + runtime node:20-alpine con usuario no-root), docker-compose.yml con servicios api, worker, postgres:15 y redis:7 con health checks, docker-compose.test.yml para tests de integración (postgres-test:5433, redis-test:6380), .dockerignore y src/worker.ts como punto de entrada del worker BullMQ.
- TASK-13: Pipeline GitLab CI/CD con stages quality (lint, typecheck, configure-registry-cleanup), test (unit-tests con cobertura Cobertura), build (imagen Docker al Container Registry) y validate (smoke test del contenedor). Runner tag `friday` en todos los jobs. Política de expiración del Registry: keep_n=5, older_than=90d, cadence=1d. Job validate con allow_failure:true por ausencia de DB/Redis en CI.
- TASK-14: README profesional con diagrama Mermaid de arquitectura hexagonal y quickstart de 5 pasos; 4 ADRs (arquitectura hexagonal, BullMQ, Prisma/PostgreSQL, verificación HMAC); CONTRIBUTING.md con convenciones de commits y flujo de MR; SECURITY.md con consideraciones de seguridad y reporte de vulnerabilidades; filemap.md actualizado con todos los archivos nuevos desde TASK-11 a TASK-14.
- TASK-15: Auditoría final de release-readiness: 211 tests unitarios (17 archivos) pasando; `yarn build` y `yarn lint` sin errores; demo.ts ejecutado con éxito (10 productos, 20 órdenes, 32 inventario); sin secretos en historial Git; `src/domain/` sin imports de node_modules confirmado; filemap.md sincronizado con árbol real (agregados `eslint.config.mjs`, `vitest.config.ts`, `src/config/prisma.ts`, `src/adapters/mock-ecommerce/`; eliminadas entradas no existentes); limitaciones conocidas documentadas en TASKS.md.
