import type {
  EcommerceAdapter,
  ListProductsOptions,
  ListOrdersOptions,
} from '../../domain/ports/adapters.js';
import type {Product} from '../../domain/entities/product.js';
import type {Order} from '../../domain/entities/order.js';
import type {Inventory} from '../../domain/entities/inventory.js';
import {AdapterError, RateLimitError} from '../../domain/errors/domain-errors.js';
import type {ShopifyConfig} from './config.js';
import {GET_PRODUCTS_QUERY, GET_PRODUCT_QUERY, UPSERT_PRODUCT_MUTATION} from './queries/products.js';
import {GET_ORDERS_QUERY} from './queries/orders.js';
import {
  mapShopifyProduct,
  mapShopifyOrder,
  type ShopifyProductNode,
  type ShopifyOrderNode,
} from './mappers.js';

interface GraphQLResponse<T> {
  data?: T;
  errors?: Array<{message: string; locations?: unknown; path?: unknown}>;
}

interface ProductsData {
  products: {
    pageInfo: {hasNextPage: boolean; endCursor: string | null};
    nodes: ShopifyProductNode[];
  };
}

interface ProductData {
  product: ShopifyProductNode | null;
}

interface ProductCreateData {
  productCreate: {
    product: {id: string; title: string; status: string} | null;
    userErrors: Array<{field: string[]; message: string}>;
  };
}

interface OrdersData {
  orders: {
    pageInfo: {hasNextPage: boolean; endCursor: string | null};
    nodes: ShopifyOrderNode[];
  };
}

const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;
const PAGE_SIZE = 50;

/**
 * Shopify Admin GraphQL adapter implementing EcommerceAdapter.
 * Uses API version 2024-01 with automatic pagination and rate-limit retry.
 */
export class ShopifyAdapter implements EcommerceAdapter {
  readonly source = 'shopify';

  constructor(private readonly config: ShopifyConfig) {}

  /**
   * Executes a GraphQL request against the Shopify Admin API.
   * Retries up to MAX_RETRIES times with exponential backoff on 429 responses.
   */
  private async graphql<T>(
    query: string,
    variables: Record<string, unknown>,
    attempt = 0,
  ): Promise<T> {
    const url = `https://${this.config.store}/admin/api/${this.config.apiVersion}/graphql.json`;

    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Access-Token': this.config.accessToken,
        },
        body: JSON.stringify({query, variables}),
      });
    } catch (err) {
      throw new AdapterError('shopify', `Network error: ${String(err)}`);
    }

    if (response.status === 429) {
      if (attempt >= MAX_RETRIES) {
        throw new RateLimitError('shopify');
      }
      const delay = RETRY_DELAY_MS * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delay));
      return this.graphql<T>(query, variables, attempt + 1);
    }

    if (!response.ok) {
      throw new AdapterError('shopify', `HTTP ${response.status}: ${response.statusText}`, response.status);
    }

    let body: GraphQLResponse<T>;
    try {
      body = (await response.json()) as GraphQLResponse<T>;
    } catch (err) {
      throw new AdapterError('shopify', `Failed to parse response: ${String(err)}`);
    }

    if (body.errors && body.errors.length > 0) {
      const messages = body.errors.map((e) => e.message).join('; ');
      throw new AdapterError('shopify', `GraphQL errors: ${messages}`);
    }

    if (body.data == null) {
      throw new AdapterError('shopify', 'Empty response data');
    }

    return body.data;
  }

  async listProducts(options?: ListProductsOptions): Promise<Product[]> {
    const limit = options?.limit ?? PAGE_SIZE;
    const all: Product[] = [];
    let cursor: string | null = options?.cursor ?? null;
    let hasNextPage = true;

    while (hasNextPage) {
      const variables: Record<string, unknown> = {
        first: Math.min(limit, PAGE_SIZE),
        after: cursor,
      };

      const data = await this.graphql<ProductsData>(GET_PRODUCTS_QUERY, variables);
      const {nodes, pageInfo} = data.products;

      for (const node of nodes) {
        all.push(mapShopifyProduct(node));
      }

      hasNextPage = pageInfo.hasNextPage && (options?.limit == null || all.length < limit);
      cursor = pageInfo.endCursor;
    }

    return all;
  }

  async getProduct(externalId: string): Promise<Product | null> {
    // Accept both numeric IDs and full GIDs
    const gid = externalId.startsWith('gid://')
      ? externalId
      : `gid://shopify/Product/${externalId}`;

    const data = await this.graphql<ProductData>(GET_PRODUCT_QUERY, {id: gid});

    if (data.product == null) return null;
    return mapShopifyProduct(data.product);
  }

  async upsertProduct(product: Product): Promise<Product> {
    const input = {
      title: product.title,
      descriptionHtml: product.description ?? '',
      status: product.status.toUpperCase(),
      tags: product.tags ?? [],
      variants: product.variants.map((v) => ({
        sku: v.sku,
        price: (v.price / 100).toFixed(2),
        compareAtPrice: v.compareAtPrice != null ? (v.compareAtPrice / 100).toFixed(2) : undefined,
        weight: v.weight,
        inventoryQuantities: [
          {
            availableQuantity: v.inventoryQuantity,
            locationId: 'gid://shopify/Location/1',
          },
        ],
      })),
    };

    const data = await this.graphql<ProductCreateData>(UPSERT_PRODUCT_MUTATION, {input});
    const {product: created, userErrors} = data.productCreate;

    if (userErrors.length > 0) {
      const messages = userErrors.map((e) => `${e.field.join('.')}: ${e.message}`).join('; ');
      throw new AdapterError('shopify', `Product upsert failed: ${messages}`);
    }

    if (created == null) {
      throw new AdapterError('shopify', 'Product upsert returned no product');
    }

    // Return the product with the new Shopify ID
    return {
      ...product,
      externalId: created.id,
      source: 'shopify',
    };
  }

  async listOrders(options?: ListOrdersOptions): Promise<Order[]> {
    const limit = options?.limit ?? PAGE_SIZE;
    const all: Order[] = [];
    let cursor: string | null = options?.cursor ?? null;
    let hasNextPage = true;

    // Build Shopify query string for filtering
    let queryFilter: string | undefined;
    if (options?.status != null) {
      queryFilter = `status:${options.status}`;
    }
    if (options?.updatedAfter != null) {
      const updatedAfterStr = options.updatedAfter.toISOString();
      queryFilter = queryFilter != null
        ? `${queryFilter} updated_at:>=${updatedAfterStr}`
        : `updated_at:>=${updatedAfterStr}`;
    }

    while (hasNextPage) {
      const variables: Record<string, unknown> = {
        first: Math.min(limit, PAGE_SIZE),
        after: cursor,
        query: queryFilter,
      };

      const data = await this.graphql<OrdersData>(GET_ORDERS_QUERY, variables);
      const {nodes, pageInfo} = data.orders;

      for (const node of nodes) {
        all.push(mapShopifyOrder(node));
      }

      hasNextPage = pageInfo.hasNextPage && (options?.limit == null || all.length < limit);
      cursor = pageInfo.endCursor;
    }

    return all;
  }

  async getOrder(externalId: string): Promise<Order | null> {
    // Shopify doesn't have a direct order(id:) query in the Admin API GraphQL
    // We use listOrders with a name filter as a workaround
    const gid = externalId.startsWith('gid://')
      ? externalId
      : `gid://shopify/Order/${externalId}`;

    // Use the orders query with an id filter
    const variables: Record<string, unknown> = {
      first: 1,
      after: null,
      query: `id:${gid}`,
    };

    const data = await this.graphql<OrdersData>(GET_ORDERS_QUERY, variables);
    const nodes = data.orders.nodes;

    if (nodes.length === 0) return null;
    return mapShopifyOrder(nodes[0] as ShopifyOrderNode);
  }

  async upsertOrder(order: Order): Promise<Order> {
    // Shopify orders are generally created by customers, not via API in Admin GraphQL.
    // This simplified implementation just returns the order as-is with source set.
    return {
      ...order,
      source: 'shopify',
    };
  }

  async updateInventory(inventory: Inventory): Promise<Inventory> {
    // Inventory updates in Shopify require inventoryAdjustQuantity mutation
    // which needs location and inventory item IDs — simplified for this starter
    return {
      ...inventory,
    };
  }

  async getInventory(sku: string): Promise<Inventory[]> {
    // Inventory in Shopify is queried via inventoryItems — simplified implementation
    // returns empty array as full implementation requires additional queries
    void sku;
    return [];
  }
}
