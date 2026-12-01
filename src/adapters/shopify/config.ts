import {z} from 'zod';

const shopifyConfigSchema = z.object({
  SHOPIFY_STORE: z.string().min(1),
  SHOPIFY_ACCESS_TOKEN: z.string().min(1),
  SHOPIFY_WEBHOOK_SECRET: z.string().optional(),
});

export interface ShopifyConfig {
  readonly store: string;
  readonly accessToken: string;
  readonly webhookSecret?: string;
  readonly apiVersion: string;
}

export function loadShopifyConfig(): ShopifyConfig {
  const result = shopifyConfigSchema.safeParse(process.env);
  if (!result.success) {
    throw new Error(
      'Missing Shopify configuration: SHOPIFY_STORE and SHOPIFY_ACCESS_TOKEN are required',
    );
  }
  return {
    store: result.data.SHOPIFY_STORE,
    accessToken: result.data.SHOPIFY_ACCESS_TOKEN,
    webhookSecret: result.data.SHOPIFY_WEBHOOK_SECRET,
    apiVersion: '2024-01',
  };
}
