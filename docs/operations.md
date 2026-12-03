# Operations Guide

Practical reference for running, configuring, and operating the Ecommerce Integration Starter.

---

## 1. Local Setup

### Prerequisites

| Requirement | Version |
|-------------|---------|
| Node.js     | 20.x    |
| Yarn Berry  | 4.x     |
| Docker      | 24+     |

### Steps

```bash
# 1. Clone the repository
git clone https://github.com/fgacv/ecommerce-integration-starter.git
cd ecommerce-integration-starter

# 2. Install dependencies
yarn install

# 3. Copy and edit environment variables
cp .env.example .env
# Edit .env with your values (see section below)

# 4. Start PostgreSQL and Redis
docker compose up -d

# 5. Run database migrations
yarn prisma migrate dev

# 6. Start API in watch mode
yarn dev
```

The API will be available at `http://localhost:3000`.  
Interactive docs: `http://localhost:3000/docs`.

---

## 2. Environment Variables

| Variable                | Description                                      | Required | Default                     |
|-------------------------|--------------------------------------------------|----------|-----------------------------|
| `PORT`                  | HTTP port the API listens on                     | No       | `3000`                      |
| `NODE_ENV`              | Runtime environment (`development`/`production`/`test`) | No | `development`           |
| `LOG_LEVEL`             | Pino log level (`trace`/`debug`/`info`/`warn`/`error`/`fatal`) | No | `info` |
| `DATABASE_URL`          | PostgreSQL connection string                     | Yes      | —                           |
| `DATABASE_URL_TEST`     | PostgreSQL connection string for tests           | No       | —                           |
| `REDIS_URL`             | Redis connection string                          | No       | `redis://localhost:6379`    |
| `ADMIN_TOKEN`           | Static bearer token for admin endpoints (min 16 chars) | Yes | —                      |
| `SHOPIFY_STORE`         | Shopify store hostname (`*.myshopify.com`)       | No       | —                           |
| `SHOPIFY_ACCESS_TOKEN`  | Shopify Admin API access token                   | No       | —                           |
| `SHOPIFY_WEBHOOK_SECRET`| Shopify webhook HMAC secret                      | No       | —                           |
| `WC_URL`                | WooCommerce store base URL                       | No       | —                           |
| `WC_CONSUMER_KEY`       | WooCommerce REST API consumer key                | No       | —                           |
| `WC_CONSUMER_SECRET`    | WooCommerce REST API consumer secret             | No       | —                           |
| `WC_WEBHOOK_SECRET`     | WooCommerce webhook HMAC secret                  | No       | —                           |

---

## 3. Worker Management

Workers are BullMQ consumers that process sync and webhook jobs from Redis queues.

### Starting workers

Workers are started by the scheduler entry point (not the API server):

```bash
# Production
node dist/workers/scheduler.js

# Development (watch mode via ts-node or tsx)
yarn dev:workers   # if configured, otherwise: npx tsx src/workers/scheduler.ts
```

### Restarting workers

In Docker Compose:

```bash
docker compose restart workers
```

On the server (systemd service):

```bash
systemctl restart eis-workers
```

### Queue monitoring

Bull Board (if configured) is typically exposed at `/admin/queues`.  
To inspect queues via CLI:

```bash
redis-cli -u "$REDIS_URL" llen "bull:sync:wait"
```

---

## 4. API Endpoints Reference

| Method | Path                    | Auth Required | Description                              |
|--------|-------------------------|---------------|------------------------------------------|
| GET    | `/health`               | No            | Liveness check — returns `{ status: "ok" }` |
| GET    | `/ready`                | No            | Readiness check — verifies DB and Redis connectivity |
| POST   | `/webhooks/shopify`     | HMAC sig      | Receives Shopify webhook events          |
| POST   | `/webhooks/woocommerce` | HMAC sig      | Receives WooCommerce webhook events      |
| GET    | `/sync/products`        | Bearer token  | Lists product sync events                |
| POST   | `/sync/products`        | Bearer token  | Enqueues a product sync job              |
| POST   | `/sync/orders`          | Bearer token  | Enqueues an order sync job               |
| POST   | `/sync/inventory`       | Bearer token  | Enqueues an inventory sync job           |
| GET    | `/sync/events`          | Bearer token  | Lists recent sync events                 |
| GET    | `/docs`                 | No            | Swagger UI (OpenAPI 3.0)                 |

### Authentication

**Webhook endpoints** verify an HMAC-SHA256 signature in the `X-Shopify-Hmac-Sha256` or `X-WC-Webhook-Signature` header against the raw request body and the configured secret. Requests with invalid signatures are rejected with `401`.

**Sync endpoints** require a `Bearer <token>` in the `Authorization` header where `<token>` matches `ADMIN_TOKEN`.

### Rate limiting

All endpoints are rate-limited to **100 requests per minute per IP address**. Exceeding the limit returns `429 Too Many Requests`. Rate limiting is disabled in `test` environment.

---

## 5. Sensitive Data Handling

The Pino logger is configured to redact the following fields before writing any log entry:

| Field path                     | Replacement  |
|-------------------------------|--------------|
| `req.headers.authorization`   | `[REDACTED]` |
| `req.body.password`           | `[REDACTED]` |
| `req.body.accessToken`        | `[REDACTED]` |
| `req.body.secret`             | `[REDACTED]` |
| `req.body.cardNumber`         | `[REDACTED]` |

Additionally, the request serializer only logs `method`, `url`, and `correlationId` — it does not log full headers or the request body by default.

Webhook HMAC secrets and platform credentials (`SHOPIFY_ACCESS_TOKEN`, `WC_CONSUMER_SECRET`, etc.) are read from environment variables and **never logged**.
