import type {Product, ProductVariant} from '../../domain/entities/product.js';
import type {Order, OrderStatus} from '../../domain/entities/order.js';

// WooCommerce product response shape
export interface WooProductResponse {
  id: number;
  name: string;
  slug: string;
  status: string; // 'publish', 'draft', 'private', 'trash'
  sku: string;
  description: string;
  short_description: string;
  price: string; // decimal string
  regular_price: string;
  sale_price: string;
  tags: Array<{id: number; name: string; slug: string}>;
  variations: number[];
}

export interface WooVariationResponse {
  id: number;
  sku: string;
  price: string;
  regular_price: string;
  sale_price: string;
  weight: string;
  stock_quantity: number | null;
  attributes: Array<{id: number; name: string; option: string}>;
}

export interface WooOrderResponse {
  id: number;
  number: string;
  status: string; // 'pending', 'processing', 'on-hold', 'completed', 'cancelled', 'refunded', 'failed'
  currency: string;
  total: string; // decimal string
  billing: {
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    address_1: string;
    city: string;
    state: string;
    postcode: string;
    country: string;
  };
  line_items: Array<{
    id: number;
    name: string;
    quantity: number;
    total: string;
    sku: string;
    price: number;
    product_id: number;
    variation_id: number;
  }>;
  date_created: string;
  date_modified: string;
}

export function mapWooProduct(
  woo: WooProductResponse,
  variations: WooVariationResponse[],
): Product {
  return {
    id: String(woo.id),
    externalId: String(woo.id),
    source: 'woocommerce',
    sku: woo.sku || `woo-${woo.id}`,
    title: woo.name,
    description: woo.description || woo.short_description || undefined,
    status: mapWooProductStatus(woo.status),
    tags: woo.tags.map((t) => t.name),
    variants:
      variations.length > 0
        ? variations.map(mapWooVariation)
        : [
            {
              id: `${woo.id}-default`,
              sku: woo.sku || `woo-${woo.id}-v`,
              title: woo.name,
              price: priceToMinorUnits(woo.price || woo.regular_price),
              compareAtPrice:
                woo.regular_price && woo.sale_price
                  ? priceToMinorUnits(woo.regular_price)
                  : undefined,
              inventoryQuantity: 0,
            },
          ],
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

function mapWooVariation(v: WooVariationResponse): ProductVariant {
  return {
    id: String(v.id),
    sku: v.sku || `woo-var-${v.id}`,
    title: v.attributes.map((a) => a.option).join(' / ') || 'Default',
    price: priceToMinorUnits(v.price || v.regular_price),
    compareAtPrice:
      v.regular_price && v.sale_price
        ? priceToMinorUnits(v.regular_price)
        : undefined,
    weight: v.weight ? Math.round(parseFloat(v.weight) * 1000) : undefined,
    inventoryQuantity: v.stock_quantity ?? 0,
  };
}

export function mapWooOrder(woo: WooOrderResponse): Order {
  return {
    id: String(woo.id),
    externalId: String(woo.id),
    source: 'woocommerce',
    status: mapWooOrderStatus(woo.status),
    customer: {
      email: woo.billing.email,
      firstName: woo.billing.first_name,
      lastName: woo.billing.last_name,
      phone: woo.billing.phone || undefined,
    },
    lineItems: woo.line_items.map((item) => ({
      id: String(item.id),
      sku: item.sku,
      title: item.name,
      quantity: item.quantity,
      unitPrice: priceToMinorUnits(String(item.price)),
      totalPrice: priceToMinorUnits(item.total),
      variantId: item.variation_id
        ? String(item.variation_id)
        : String(item.product_id),
    })),
    totalPrice: priceToMinorUnits(woo.total),
    currency: woo.currency,
    createdAt: new Date(woo.date_created),
    updatedAt: new Date(woo.date_modified),
  };
}

function priceToMinorUnits(price: string): number {
  if (!price || price === '') return 0;
  return Math.round(parseFloat(price) * 100);
}

function mapWooProductStatus(status: string): Product['status'] {
  if (status === 'publish') return 'active';
  if (status === 'draft') return 'draft';
  return 'archived';
}

function mapWooOrderStatus(status: string): OrderStatus {
  const map: Record<string, OrderStatus> = {
    pending: 'pending',
    processing: 'processing',
    'on-hold': 'pending',
    completed: 'delivered',
    cancelled: 'cancelled',
    refunded: 'cancelled',
    failed: 'cancelled',
  };
  return map[status] ?? 'pending';
}
