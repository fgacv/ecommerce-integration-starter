import type {FastifyInstance} from 'fastify';
import {
  NotFoundError,
  ConflictError,
  ValidationError,
  UnauthorizedError,
  RateLimitError,
} from '../../domain/errors/domain-errors.js';

export function registerErrorHandler(fastify: FastifyInstance): void {
  fastify.setErrorHandler((error, request, reply) => {
    const correlationId = request.headers['x-correlation-id'] as
      | string
      | undefined;

    if (error instanceof NotFoundError) {
      return reply.status(404).send({
        error: 'Not Found',
        message: error.message,
        code: error.code,
        correlationId,
      });
    }
    if (error instanceof ConflictError) {
      return reply.status(409).send({
        error: 'Conflict',
        message: error.message,
        code: error.code,
        correlationId,
      });
    }
    if (error instanceof ValidationError) {
      return reply.status(422).send({
        error: 'Unprocessable Entity',
        message: error.message,
        code: error.code,
        correlationId,
      });
    }
    if (error instanceof UnauthorizedError) {
      return reply.status(401).send({
        error: 'Unauthorized',
        message: error.message,
        code: error.code,
        correlationId,
      });
    }
    if (error instanceof RateLimitError) {
      return reply.status(429).send({
        error: 'Too Many Requests',
        message: error.message,
        code: error.code,
        correlationId,
      });
    }

    // Fastify validation errors
    const fastifyError = error as Record<string, unknown>;
    if ('validation' in fastifyError && fastifyError['validation']) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Validation failed',
        details: fastifyError['validation'],
        correlationId,
      });
    }

    // Default 500
    fastify.log.error({err: error, correlationId}, 'Unhandled error');
    return reply.status(500).send({
      error: 'Internal Server Error',
      message: 'An unexpected error occurred',
      correlationId,
    });
  });
}
