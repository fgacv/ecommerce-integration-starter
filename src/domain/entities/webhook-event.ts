export type WebhookStatus = 'received' | 'processing' | 'processed' | 'failed';

export interface WebhookEvent {
  readonly id: string;
  readonly source: string; // 'shopify' | 'woocommerce'
  readonly topic: string; // e.g. 'orders/create'
  readonly externalId: string; // for idempotency dedup
  readonly payload: Record<string, unknown>;
  readonly status: WebhookStatus;
  readonly processedAt?: Date;
  readonly createdAt: Date;
}
