import {z} from 'zod';

const wooConfigSchema = z.object({
  WC_URL: z.string().url(),
  WC_CONSUMER_KEY: z.string().min(1),
  WC_CONSUMER_SECRET: z.string().min(1),
  WC_WEBHOOK_SECRET: z.string().optional(),
});

export interface WooCommerceConfig {
  readonly url: string;
  readonly consumerKey: string;
  readonly consumerSecret: string;
  readonly webhookSecret?: string;
}

export function loadWooConfig(): WooCommerceConfig {
  const result = wooConfigSchema.safeParse(process.env);
  if (!result.success) {
    throw new Error(
      'Missing WooCommerce configuration: WC_URL, WC_CONSUMER_KEY, WC_CONSUMER_SECRET are required',
    );
  }
  return {
    url: result.data.WC_URL,
    consumerKey: result.data.WC_CONSUMER_KEY,
    consumerSecret: result.data.WC_CONSUMER_SECRET,
    webhookSecret: result.data.WC_WEBHOOK_SECRET,
  };
}
