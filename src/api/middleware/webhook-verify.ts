import {createHmac, timingSafeEqual} from 'crypto';

export type WebhookPlatform = 'shopify' | 'woocommerce';

/**
 * Verifies a Shopify webhook signature.
 * Shopify sends base64(HMAC-SHA256(rawBody, secret)) in X-Shopify-Hmac-Sha256.
 */
export function verifyShopifyWebhook(rawBody: Buffer, signature: string, secret: string): boolean {
  if (!signature) return false;
  const computed = createHmac('sha256', secret).update(rawBody).digest('base64');
  const expected = Buffer.from(signature, 'base64');
  const actual = Buffer.from(computed, 'base64');
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}

/**
 * Verifies a WooCommerce webhook signature.
 * WooCommerce sends base64(HMAC-SHA256(rawBody, secret)) in X-WC-Webhook-Signature.
 */
export function verifyWooCommerceWebhook(rawBody: Buffer, signature: string, secret: string): boolean {
  if (!signature) return false;
  const computed = createHmac('sha256', secret).update(rawBody).digest('base64');
  const expected = Buffer.from(signature, 'base64');
  const actual = Buffer.from(computed, 'base64');
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}
