import type {
  EcommerceAdapter,
  ListProductsOptions,
  ListOrdersOptions,
} from '../../domain/ports/adapters.js';
import type {Product} from '../../domain/entities/product.js';
import type {Order} from '../../domain/entities/order.js';
import type {Inventory} from '../../domain/entities/inventory.js';
import {AdapterError} from '../../domain/errors/domain-errors.js';
import type {WooCommerceConfig} from './config.js';
import {buildOAuthHeader} from './auth.js';
import {
  mapWooProduct,
  mapWooOrder,
  type WooProductResponse,
  type WooVariationResponse,
  type WooOrderResponse,
} from './mappers.js';

const PAGE_SIZE = 100;

/**
 * WooCommerce REST API v3 adapter implementing EcommerceAdapter.
 * Uses OAuth 1.0a with HMAC-SHA256 for authentication and automatic
 * pagination for list operations.
 */
export class WooCommerceAdapter implements EcommerceAdapter {
  readonly source = 'woocommerce';

  constructor(private readonly config: WooCommerceConfig) {}

  private buildUrl(path: string, params: Record<string, string> = {}): string {
    const url = new URL(`${this.config.url}/wp-json/wc/v3${path}`);
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, v);
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    params: Record<string, string> = {},
    body?: unknown,
  ): Promise<T> {
    const baseUrl = `${this.config.url}/wp-json/wc/v3${path}`;
    const url = this.buildUrl(path, params);
    const authHeader = buildOAuthHeader(
      method,
      baseUrl,
      this.config.consumerKey,
      this.config.consumerSecret,
    );

    const fetchOptions: RequestInit = {
      method,
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
    };

    if (body !== undefined) {
      fetchOptions.body = JSON.stringify(body);
    }

    const response = await fetch(url, fetchOptions);

    if (!response.ok) {
      throw new AdapterError(
        'woocommerce',
        `HTTP ${response.status}: ${response.statusText}`,
        response.status,
      );
    }

    return response.json() as Promise<T>;
  }

  async listProducts(options?: ListProductsOptions): Promise<Product[]> {
    const allProducts: Product[] = [];
    let page = 1;

    while (true) {
      const params: Record<string, string> = {
        per_page: String(PAGE_SIZE),
        page: String(page),
      };

      const wooProducts = await this.request<WooProductResponse[]>(
        'GET',
        '/products',
        params,
      );
      if (wooProducts.length === 0) break;

      for (const woo of wooProducts) {
        let variations: WooVariationResponse[] = [];
        if (woo.variations.length > 0) {
          variations = await this.request<WooVariationResponse[]>(
            'GET',
            `/products/${woo.id}/variations`,
            {per_page: '100'},
          );
        }
        allProducts.push(mapWooProduct(woo, variations));
      }

      if (wooProducts.length < PAGE_SIZE) break;
      page++;
    }

    if (options?.limit != null) {
      return allProducts.slice(0, options.limit);
    }

    return allProducts;
  }

  async getProduct(externalId: string): Promise<Product | null> {
    try {
      const woo = await this.request<WooProductResponse>(
        'GET',
        `/products/${externalId}`,
      );
      let variations: WooVariationResponse[] = [];
      if (woo.variations.length > 0) {
        variations = await this.request<WooVariationResponse[]>(
          'GET',
          `/products/${externalId}/variations`,
          {per_page: '100'},
        );
      }
      return mapWooProduct(woo, variations);
    } catch (err) {
      if (err instanceof AdapterError && err.statusCode === 404) {
        return null;
      }
      throw err;
    }
  }

  async upsertProduct(product: Product): Promise<Product> {
    // Simplified: returns product with woocommerce source set.
    // Full implementation would POST/PUT to /products with full payload.
    return {
      ...product,
      source: 'woocommerce',
    };
  }

  async listOrders(options?: ListOrdersOptions): Promise<Order[]> {
    const allOrders: Order[] = [];
    let page = 1;

    while (true) {
      const params: Record<string, string> = {
        per_page: String(PAGE_SIZE),
        page: String(page),
      };
      if (options?.status != null) {
        params['status'] = options.status;
      }

      const wooOrders = await this.request<WooOrderResponse[]>(
        'GET',
        '/orders',
        params,
      );
      if (wooOrders.length === 0) break;

      allOrders.push(...wooOrders.map(mapWooOrder));
      if (wooOrders.length < PAGE_SIZE) break;
      page++;
    }

    if (options?.limit != null) {
      return allOrders.slice(0, options.limit);
    }

    return allOrders;
  }

  async getOrder(externalId: string): Promise<Order | null> {
    try {
      const woo = await this.request<WooOrderResponse>(
        'GET',
        `/orders/${externalId}`,
      );
      return mapWooOrder(woo);
    } catch (err) {
      if (err instanceof AdapterError && err.statusCode === 404) {
        return null;
      }
      throw err;
    }
  }

  async upsertOrder(order: Order): Promise<Order> {
    // Simplified: returns order with woocommerce source set.
    // Full implementation would POST/PUT to /orders with full payload.
    return {
      ...order,
      source: 'woocommerce',
    };
  }

  async updateInventory(inventory: Inventory): Promise<Inventory> {
    // WooCommerce inventory is managed per-variation stock_quantity.
    // Simplified implementation — full impl would update variation stock via
    // PUT /products/<id>/variations/<variation_id> with stock_quantity field.
    return inventory;
  }

  async getInventory(sku: string): Promise<Inventory[]> {
    // Simplified — full implementation would search variants by SKU and
    // return stock data for each matching variation.
    void sku;
    return [];
  }
}
