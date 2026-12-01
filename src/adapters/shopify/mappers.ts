import type {Product, ProductVariant, ProductStatus} from '../../domain/entities/product.js';
import type {Order, Customer, OrderLineItem, OrderStatus} from '../../domain/entities/order.js';

export interface ShopifyVariantNode {
  readonly id: string;
  readonly sku: string;
  readonly title: string;
  readonly price: string;
  readonly compareAtPrice?: string | null;
  readonly weight?: number | null;
  readonly inventoryQuantity: number;
}

export interface ShopifyProductNode {
  readonly id: string;
  readonly title: string;
  readonly descriptionHtml?: string | null;
  readonly status: string;
  readonly tags: string[];
  readonly variants: {
    readonly nodes: ShopifyVariantNode[];
  };
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ShopifyMoneyV2 {
  readonly amount: string;
  readonly currencyCode: string;
}

export interface ShopifyMoneySet {
  readonly shopMoney: ShopifyMoneyV2;
}

export interface ShopifyLineItemVariant {
  readonly id: string;
  readonly sku: string | null;
}

export interface ShopifyLineItemNode {
  readonly id: string;
  readonly title: string;
  readonly quantity: number;
  readonly originalUnitPriceSet: ShopifyMoneySet;
  readonly variant?: ShopifyLineItemVariant | null;
}

export interface ShopifyShippingAddress {
  readonly firstName?: string | null;
  readonly lastName?: string | null;
  readonly address1?: string | null;
  readonly city?: string | null;
  readonly country?: string | null;
  readonly zip?: string | null;
}

export interface ShopifyOrderNode {
  readonly id: string;
  readonly name: string;
  readonly displayFulfillmentStatus: string;
  readonly displayFinancialStatus: string;
  readonly email?: string | null;
  readonly phone?: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly totalPriceSet: ShopifyMoneySet;
  readonly lineItems: {
    readonly nodes: ShopifyLineItemNode[];
  };
  readonly shippingAddress?: ShopifyShippingAddress | null;
}

/**
 * Converts a Shopify decimal price string (e.g., "29.99") to integer minor units (cents).
 */
export function priceToMinorUnits(price: string): number {
  return Math.round(parseFloat(price) * 100);
}

/**
 * Extracts the numeric ID from a Shopify global ID (e.g., "gid://shopify/Product/123" → "123").
 */
export function extractShopifyId(gid: string): string {
  const parts = gid.split('/');
  return parts[parts.length - 1] ?? gid;
}

export function mapShopifyProductStatus(status: string): ProductStatus {
  switch (status.toUpperCase()) {
    case 'ACTIVE':
      return 'active';
    case 'DRAFT':
      return 'draft';
    case 'ARCHIVED':
      return 'archived';
    default:
      return 'draft';
  }
}

export function mapShopifyOrderStatus(fulfillment: string, financial: string): OrderStatus {
  const f = fulfillment.toUpperCase();
  const p = financial.toUpperCase();

  if (p === 'REFUNDED') return 'refunded';
  if (p === 'VOIDED') return 'cancelled';
  if (f === 'FULFILLED') return 'delivered';
  if (f === 'PARTIAL' || f === 'IN_PROGRESS') return 'shipped';
  if (p === 'PAID' || p === 'PARTIALLY_PAID') return 'confirmed';
  if (p === 'PENDING') return 'pending';
  return 'pending';
}

export function mapShopifyVariant(node: ShopifyVariantNode): ProductVariant {
  return {
    id: extractShopifyId(node.id),
    sku: node.sku,
    title: node.title,
    price: priceToMinorUnits(node.price),
    compareAtPrice: node.compareAtPrice != null ? priceToMinorUnits(node.compareAtPrice) : undefined,
    weight: node.weight ?? undefined,
    inventoryQuantity: node.inventoryQuantity,
    externalId: node.id,
  };
}

export function mapShopifyProduct(node: ShopifyProductNode): Product {
  const variants = node.variants.nodes.map(mapShopifyVariant);
  const firstSku = variants[0]?.sku ?? extractShopifyId(node.id);

  return {
    id: extractShopifyId(node.id),
    externalId: node.id,
    source: 'shopify',
    sku: firstSku,
    title: node.title,
    description: node.descriptionHtml ?? undefined,
    status: mapShopifyProductStatus(node.status),
    variants,
    tags: node.tags,
    createdAt: new Date(node.createdAt),
    updatedAt: new Date(node.updatedAt),
  };
}

export function mapShopifyOrder(node: ShopifyOrderNode): Order {
  const lineItems: OrderLineItem[] = node.lineItems.nodes.map((item) => {
    const unitPrice = priceToMinorUnits(item.originalUnitPriceSet.shopMoney.amount);
    return {
      id: extractShopifyId(item.id),
      sku: item.variant?.sku ?? '',
      title: item.title,
      quantity: item.quantity,
      unitPrice,
      totalPrice: unitPrice * item.quantity,
      variantId: item.variant != null ? extractShopifyId(item.variant.id) : undefined,
      externalId: item.id,
    };
  });

  const shipping = node.shippingAddress;
  const customer: Customer = {
    email: node.email ?? '',
    firstName: shipping?.firstName ?? undefined,
    lastName: shipping?.lastName ?? undefined,
    phone: node.phone ?? undefined,
  };

  return {
    id: extractShopifyId(node.id),
    externalId: node.id,
    source: 'shopify',
    status: mapShopifyOrderStatus(node.displayFulfillmentStatus, node.displayFinancialStatus),
    customer,
    lineItems,
    totalPrice: priceToMinorUnits(node.totalPriceSet.shopMoney.amount),
    currency: node.totalPriceSet.shopMoney.currencyCode,
    createdAt: new Date(node.createdAt),
    updatedAt: new Date(node.updatedAt),
  };
}
