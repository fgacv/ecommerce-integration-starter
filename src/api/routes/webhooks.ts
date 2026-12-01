import type {FastifyPluginAsync} from 'fastify';
import type {WebhookEventRepository} from '../../domain/ports/repositories.js';
import {env} from '../../config/env.js';
import {verifyShopifyWebhook, verifyWooCommerceWebhook} from '../middleware/webhook-verify.js';
import {handleWebhook, type WebhookRequest} from '../handlers/webhook-handler.js';

export interface WebhookRouteOptions {
  webhookEvents: WebhookEventRepository;
}

const webhookRoutes: FastifyPluginAsync<WebhookRouteOptions> = async (fastify, opts) => {
  /**
   * POST /webhooks/shopify
   * Receives Shopify webhooks verified with HMAC-SHA256.
   * Signature header: X-Shopify-Hmac-Sha256 (base64)
   * Topic header: X-Shopify-Topic
   */
  fastify.post(
    '/webhooks/shopify',
    {
      schema: {
        description: 'Shopify webhook ingestion endpoint',
        tags: ['Webhooks'],
      },
    },
    async (request, reply) => {
      const secret = env.SHOPIFY_WEBHOOK_SECRET;
      if (!secret) {
        return reply.status(503).send({
          error: 'Service Unavailable',
          message: 'Shopify webhook secret not configured',
        });
      }

      const signature =
        (request.headers['x-shopify-hmac-sha256'] as string | undefined) ?? '';
      const topic =
        (request.headers['x-shopify-topic'] as string | undefined) ?? '';
      const payload = (request.body as Record<string, unknown>) ?? {};
      const externalId = String(payload['id'] ?? '');

      return handleWebhook(request as WebhookRequest, reply, opts, {
        source: 'shopify',
        topic,
        externalId,
        verify: verifyShopifyWebhook,
        signature,
        secret,
      });
    },
  );

  /**
   * POST /webhooks/woocommerce
   * Receives WooCommerce webhooks verified with HMAC-SHA256.
   * Signature header: X-WC-Webhook-Signature (base64)
   * Topic header: X-WC-Webhook-Topic
   */
  fastify.post(
    '/webhooks/woocommerce',
    {
      schema: {
        description: 'WooCommerce webhook ingestion endpoint',
        tags: ['Webhooks'],
      },
    },
    async (request, reply) => {
      const secret = env.WC_WEBHOOK_SECRET;
      if (!secret) {
        return reply.status(503).send({
          error: 'Service Unavailable',
          message: 'WooCommerce webhook secret not configured',
        });
      }

      const signature =
        (request.headers['x-wc-webhook-signature'] as string | undefined) ?? '';
      const topic =
        (request.headers['x-wc-webhook-topic'] as string | undefined) ?? '';
      const payload = (request.body as Record<string, unknown>) ?? {};
      const externalId = String(payload['id'] ?? '');

      return handleWebhook(request as WebhookRequest, reply, opts, {
        source: 'woocommerce',
        topic,
        externalId,
        verify: verifyWooCommerceWebhook,
        signature,
        secret,
      });
    },
  );
};

export default webhookRoutes;
