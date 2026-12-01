import {randomUUID, timingSafeEqual} from 'node:crypto';
import type {FastifyPluginAsync, FastifyRequest, FastifyReply} from 'fastify';
import type {SyncEventRepository} from '../../domain/ports/repositories.js';
import {env} from '../../config/env.js';
import {
  syncProductsQueue,
  syncOrdersQueue,
  syncInventoryQueue,
} from '../../workers/queues.js';

export interface SyncRouteOptions {
  syncEvents: SyncEventRepository;
}

/**
 * Timing-safe admin token check.
 * Returns true when the provided Bearer token matches the configured ADMIN_TOKEN.
 */
function isAdminAuthorized(request: FastifyRequest): boolean {
  const authHeader = request.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const provided = authHeader.slice(7); // strip 'Bearer '
  const expected = env.ADMIN_TOKEN;

  const a = Buffer.from(provided);
  const b = Buffer.from(expected);

  if (a.length !== b.length) {
    // Run a dummy comparison to avoid leaking length information via timing
    timingSafeEqual(Buffer.alloc(a.length), Buffer.alloc(a.length));
    return false;
  }
  return timingSafeEqual(a, b);
}

function requireAdminAuth(
  request: FastifyRequest,
  reply: FastifyReply,
): boolean {
  if (!isAdminAuthorized(request)) {
    void reply.code(401).send({
      error: 'Unauthorized',
      message: 'Valid Bearer token required',
    });
    return false;
  }
  return true;
}

const syncRoutes: FastifyPluginAsync<SyncRouteOptions> = async (fastify, opts) => {
  /**
   * POST /sync/products
   * Enqueues a product sync job and returns 202 with jobId + syncEventId.
   */
  fastify.post(
    '/sync/products',
    {
      schema: {
        description: 'Trigger a product sync from ERP to ecommerce platform',
        tags: ['Sync'],
        body: {
          type: 'object',
          properties: {
            source: {type: 'string'},
            externalId: {type: 'string'},
          },
        },
        response: {
          202: {
            type: 'object',
            properties: {
              jobId: {type: 'string'},
              syncEventId: {type: 'string'},
            },
          },
          401: {
            type: 'object',
            properties: {
              error: {type: 'string'},
              message: {type: 'string'},
            },
          },
        },
      },
    },
    async (request, reply) => {
      if (!requireAdminAuth(request, reply)) return;

      const body = (request.body ?? {}) as {source?: string; externalId?: string};
      const source = body.source ?? 'api';
      const externalId = body.externalId ?? 'all';

      const syncEvent = await opts.syncEvents.create({
        entityType: 'product',
        entityId: randomUUID(),
        action: 'update',
        source,
        status: 'processing',
      });

      const job = await syncProductsQueue.add('sync-product', {
        externalId,
        source,
        entityType: 'product',
      });

      return reply.code(202).send({jobId: String(job.id), syncEventId: syncEvent.id});
    },
  );

  /**
   * POST /sync/orders
   * Enqueues an order sync job and returns 202 with jobId + syncEventId.
   */
  fastify.post(
    '/sync/orders',
    {
      schema: {
        description: 'Trigger an order sync from ERP to ecommerce platform',
        tags: ['Sync'],
        body: {
          type: 'object',
          properties: {
            source: {type: 'string'},
            externalId: {type: 'string'},
          },
        },
        response: {
          202: {
            type: 'object',
            properties: {
              jobId: {type: 'string'},
              syncEventId: {type: 'string'},
            },
          },
          401: {
            type: 'object',
            properties: {
              error: {type: 'string'},
              message: {type: 'string'},
            },
          },
        },
      },
    },
    async (request, reply) => {
      if (!requireAdminAuth(request, reply)) return;

      const body = (request.body ?? {}) as {source?: string; externalId?: string};
      const source = body.source ?? 'api';
      const externalId = body.externalId ?? 'all';

      const syncEvent = await opts.syncEvents.create({
        entityType: 'order',
        entityId: randomUUID(),
        action: 'update',
        source,
        status: 'processing',
      });

      const job = await syncOrdersQueue.add('sync-order', {
        externalId,
        source,
        entityType: 'order',
      });

      return reply.code(202).send({jobId: String(job.id), syncEventId: syncEvent.id});
    },
  );

  /**
   * POST /sync/inventory
   * Enqueues an inventory sync job and returns 202 with jobId + syncEventId.
   */
  fastify.post(
    '/sync/inventory',
    {
      schema: {
        description: 'Trigger an inventory sync from ERP to ecommerce platform',
        tags: ['Sync'],
        body: {
          type: 'object',
          properties: {
            source: {type: 'string'},
            externalId: {type: 'string'},
          },
        },
        response: {
          202: {
            type: 'object',
            properties: {
              jobId: {type: 'string'},
              syncEventId: {type: 'string'},
            },
          },
          401: {
            type: 'object',
            properties: {
              error: {type: 'string'},
              message: {type: 'string'},
            },
          },
        },
      },
    },
    async (request, reply) => {
      if (!requireAdminAuth(request, reply)) return;

      const body = (request.body ?? {}) as {source?: string; externalId?: string};
      const source = body.source ?? 'api';
      const externalId = body.externalId ?? 'all';

      const syncEvent = await opts.syncEvents.create({
        entityType: 'inventory',
        entityId: randomUUID(),
        action: 'update',
        source,
        status: 'processing',
      });

      const job = await syncInventoryQueue.add('sync-inventory', {
        externalId,
        source,
        entityType: 'inventory',
      });

      return reply.code(202).send({jobId: String(job.id), syncEventId: syncEvent.id});
    },
  );

  /**
   * GET /sync/events
   * Returns a paginated list of sync events, optionally filtered by status.
   * Query params: ?page=1&limit=20&status=failed
   */
  fastify.get(
    '/sync/events',
    {
      schema: {
        description: 'List sync events with optional filtering and pagination',
        tags: ['Sync'],
        querystring: {
          type: 'object',
          properties: {
            page: {type: 'integer', minimum: 1, default: 1},
            limit: {type: 'integer', minimum: 1, maximum: 100, default: 20},
            status: {type: 'string', enum: ['pending', 'processing', 'success', 'failed']},
          },
        },
        response: {
          200: {
            type: 'object',
            properties: {
              data: {type: 'array'},
              total: {type: 'integer'},
              page: {type: 'integer'},
              limit: {type: 'integer'},
            },
          },
          401: {
            type: 'object',
            properties: {
              error: {type: 'string'},
              message: {type: 'string'},
            },
          },
        },
      },
    },
    async (request, reply) => {
      if (!requireAdminAuth(request, reply)) return;

      const query = request.query as {page?: number; limit?: number; status?: string};
      const page = Math.max(1, query.page ?? 1);
      const limit = Math.min(100, Math.max(1, query.limit ?? 20));
      const status = query.status;

      const allEvents = await opts.syncEvents.list(status ? {status} : undefined);
      const total = allEvents.length;
      const start = (page - 1) * limit;
      const data = allEvents.slice(start, start + limit);

      return reply.send({data, total, page, limit});
    },
  );
};

export default syncRoutes;
