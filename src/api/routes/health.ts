import type {FastifyPluginAsync} from 'fastify';
import {prisma} from '../../config/prisma.js';

const healthRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get(
    '/health',
    {
      schema: {
        description: 'Liveness check',
        tags: ['System'],
        response: {
          200: {
            type: 'object',
            properties: {
              status: {type: 'string'},
            },
          },
        },
      },
    },
    async (_request, reply) => {
      return reply.send({status: 'ok'});
    },
  );

  fastify.get(
    '/ready',
    {
      schema: {
        description: 'Readiness check — verifies DB connectivity',
        tags: ['System'],
        response: {
          200: {
            type: 'object',
            properties: {
              status: {type: 'string'},
              db: {type: 'string'},
            },
          },
          503: {
            type: 'object',
            properties: {
              status: {type: 'string'},
              error: {type: 'string'},
            },
          },
        },
      },
    },
    async (_request, reply) => {
      try {
        await prisma.$queryRaw`SELECT 1`;
        return reply.send({status: 'ok', db: 'ok'});
      } catch {
        return reply
          .status(503)
          .send({status: 'error', error: 'Database unavailable'});
      }
    },
  );
};

export default healthRoutes;
