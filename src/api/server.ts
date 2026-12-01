import Fastify, {type FastifyInstance, type FastifyRequest} from 'fastify';
import cors from '@fastify/cors';
import rateLimitPlugin from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import {env} from '../config/env.js';
import {buildContainer} from '../config/container.js';
import type {WebhookEventRepository} from '../domain/ports/repositories.js';
import correlationIdPlugin from './middleware/correlation-id.js';
import {registerErrorHandler} from './middleware/error-handler.js';
import healthRoutes from './routes/health.js';
import webhookRoutes from './routes/webhooks.js';
import syncRoutes from './routes/sync.js';

// Extend FastifyRequest to carry the raw request body for HMAC verification.
declare module 'fastify' {
  interface FastifyRequest {
    rawBody?: Buffer;
  }
}

export interface ServerDeps {
  webhookEvents?: WebhookEventRepository;
}

export async function buildServer(deps?: ServerDeps): Promise<FastifyInstance> {
  const fastify = Fastify({
    logger: {
      level: env.LOG_LEVEL,
      serializers: {
        req(req) {
          return {
            method: req.method,
            url: req.url,
            correlationId: req.headers['x-correlation-id'],
          };
        },
      },
      redact: {
        paths: [
          'req.headers.authorization',
          'req.body.password',
          'req.body.accessToken',
          'req.body.secret',
          'req.body.cardNumber',
        ],
        censor: '[REDACTED]',
      },
    },
  });

  // Raw body capture: replace the default JSON parser so webhook handlers can
  // verify HMAC signatures against the unmodified bytes that arrived.
  fastify.addContentTypeParser(
    'application/json',
    {parseAs: 'buffer'},
    (req: FastifyRequest, body: Buffer, done: (err: Error | null, body?: unknown) => void) => {
      try {
        const json: unknown = JSON.parse(body.toString('utf8'));
        req.rawBody = body;
        done(null, json);
      } catch (err) {
        done(err as Error, undefined);
      }
    },
  );

  // Plugins
  await fastify.register(cors, {origin: true});
  await fastify.register(rateLimitPlugin, {
    max: 100,
    timeWindow: '1 minute',
    skipOnError: false,
    keyGenerator: (req) => req.ip,
    // Skip rate limiting in test environment to allow inject() calls freely
    allowList: () => env.NODE_ENV === 'test',
  });
  await fastify.register(correlationIdPlugin);

  // OpenAPI
  await fastify.register(swagger, {
    openapi: {
      info: {
        title: 'Ecommerce Integration API',
        version: '1.0.0',
        description: 'API for syncing ecommerce platforms with ERP systems',
      },
      tags: [
        {name: 'System', description: 'Health and readiness endpoints'},
        {name: 'Webhooks', description: 'Webhook ingestion endpoints'},
      ],
    },
  });
  await fastify.register(swaggerUi, {
    routePrefix: '/docs',
  });

  // Error handler
  registerErrorHandler(fastify);

  // Resolve dependencies: use injected overrides (useful in tests) or build a
  // real container that connects to the configured database.
  const container = buildContainer();
  const webhookEvents = deps?.webhookEvents ?? container.webhookEvents;

  // Routes
  await fastify.register(healthRoutes);
  await fastify.register(webhookRoutes, {webhookEvents});
  await fastify.register(syncRoutes, {syncEvents: container.syncEvents});

  return fastify;
}
