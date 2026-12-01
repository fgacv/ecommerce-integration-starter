import type {FastifyPluginAsync} from 'fastify';
import {randomUUID} from 'crypto';
import fp from 'fastify-plugin';

const correlationIdPlugin: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('onRequest', async (request, reply) => {
    const correlationId =
      (request.headers['x-correlation-id'] as string | undefined) ??
      randomUUID();
    request.headers['x-correlation-id'] = correlationId;
    void reply.header('X-Correlation-Id', correlationId);
  });
};

export default fp(correlationIdPlugin, {name: 'correlation-id'});
