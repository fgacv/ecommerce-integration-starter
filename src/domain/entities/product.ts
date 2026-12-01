export type ProductStatus = 'active' | 'draft' | 'archived';

export interface ProductVariant {
  readonly id: string;
  readonly sku: string;
  readonly title: string;
  readonly price: number; // in minor units (cents)
  readonly compareAtPrice?: number;
  readonly weight?: number; // grams
  readonly inventoryQuantity: number;
  readonly externalId?: string;
}

export interface Product {
  readonly id: string;
  readonly externalId?: string; // source platform id
  readonly source?: string; // 'shopify' | 'woocommerce' | 'erp'
  readonly sku: string;
  readonly title: string;
  readonly description?: string;
  readonly status: ProductStatus;
  readonly variants: ProductVariant[];
  readonly tags?: string[];
  readonly createdAt: Date;
  readonly updatedAt: Date;
}
