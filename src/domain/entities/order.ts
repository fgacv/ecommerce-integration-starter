export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'refunded';

export interface Customer {
  readonly email: string;
  readonly firstName?: string;
  readonly lastName?: string;
  readonly phone?: string;
}

export interface OrderLineItem {
  readonly id: string;
  readonly sku: string;
  readonly title: string;
  readonly quantity: number;
  readonly unitPrice: number; // minor units
  readonly totalPrice: number; // minor units
  readonly variantId?: string;
  readonly externalId?: string;
}

export interface Order {
  readonly id: string;
  readonly externalId: string; // platform order id
  readonly source: string; // 'shopify' | 'woocommerce' | 'erp'
  readonly status: OrderStatus;
  readonly customer: Customer;
  readonly lineItems: OrderLineItem[];
  readonly totalPrice: number; // minor units
  readonly currency: string; // ISO 4217
  readonly notes?: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}
