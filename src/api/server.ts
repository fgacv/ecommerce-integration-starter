import Fastify, {type FastifyInstance} from 'fastify';
import cors from '@fastify/cors';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import {env} from '../config/env.js';
import correlationIdPlugin from './middleware/correlation-id.js';
import {registerErrorHandler} from './middleware/error-handler.js';
import healthRoutes from './routes/health.js';

export async function buildServer(): Promise<FastifyInstance> {
  const fastify = Fastify({
    logger: {
      level: env.LOG_LEVEL,
    },
  });

  // Plugins
  await fastify.register(cors, {origin: true});
  await fastify.register(correlationIdPlugin);

  // OpenAPI
  await fastify.register(swagger, {
    openapi: {
      info: {
        title: 'Ecommerce Integration API',
        version: '1.0.0',
        description: 'API for syncing ecommerce platforms with ERP systems',
      },
      tags: [{name: 'System', description: 'Health and readiness endpoints'}],
    },
  });
  await fastify.register(swaggerUi, {
    routePrefix: '/docs',
  });

  // Error handler
  registerErrorHandler(fastify);

  // Routes
  await fastify.register(healthRoutes);

  return fastify;
}
