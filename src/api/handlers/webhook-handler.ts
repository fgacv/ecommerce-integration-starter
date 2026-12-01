import type {FastifyRequest, FastifyReply} from 'fastify';
import type {WebhookEventRepository} from '../../domain/ports/repositories.js';

export interface WebhookHandlerDeps {
  webhookEvents: WebhookEventRepository;
}

export interface WebhookHandlerOptions {
  source: 'shopify' | 'woocommerce';
  topic: string;
  externalId: string;
  verify: (rawBody: Buffer, signature: string, secret: string) => boolean;
  signature: string;
  secret: string;
}

/** Request type extended with rawBody for HMAC verification. */
export type WebhookRequest = FastifyRequest & {rawBody?: Buffer};

/**
 * Shared webhook ingestion logic.
 *
 * Flow:
 * 1. Verify HMAC signature — 401 on failure.
 * 2. Check idempotency by (externalId, source) — return 200 if already seen.
 * 3. Persist WebhookEvent with status `received`.
 * 4. Return 200.
 */
export async function handleWebhook(
  request: WebhookRequest,
  reply: FastifyReply,
  deps: WebhookHandlerDeps,
  options: WebhookHandlerOptions,
): Promise<FastifyReply> {
  const {rawBody} = request;

  if (!rawBody) {
    return reply.status(401).send({
      error: 'Unauthorized',
      message: 'Raw body unavailable for signature verification',
    });
  }

  const isValid = options.verify(rawBody, options.signature, options.secret);
  if (!isValid) {
    return reply.status(401).send({
      error: 'Unauthorized',
      message: 'Invalid webhook signature',
    });
  }

  // Idempotency: if we have already seen this (externalId, source), skip processing
  const existing = await deps.webhookEvents.findByExternalId(options.externalId, options.source);
  if (existing) {
    return reply.status(200).send({status: 'ok', duplicate: true});
  }

  // Persist the event for downstream processing (BullMQ job enqueued in TASK-09)
  await deps.webhookEvents.create({
    source: options.source,
    topic: options.topic,
    externalId: options.externalId,
    payload: (request.body as Record<string, unknown>) ?? {},
    status: 'received',
    processedAt: undefined,
  });

  return reply.status(200).send({status: 'ok'});
}
