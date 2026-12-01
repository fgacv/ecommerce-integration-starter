import {describe, it, expect, beforeAll, afterEach, afterAll} from 'vitest';
import {setupServer} from 'msw/node';
import {http, HttpResponse} from 'msw';

// Set env vars before importing the adapter
process.env['SHOPIFY_STORE'] = 'test-store.myshopify.com';
process.env['SHOPIFY_ACCESS_TOKEN'] = 'test-token-abc123';

// Import after env vars are set
const {ShopifyAdapter} = await import(
  '../../../../src/adapters/shopify/ShopifyAdapter.js'
);
const {loadShopifyConfig} = await import(
  '../../../../src/adapters/shopify/config.js'
);

const GRAPHQL_URL = 'https://test-store.myshopify.com/admin/api/2024-01/graphql.json';

const mockProductNode = {
  id: 'gid://shopify/Product/123',
  title: 'Test Product',
  descriptionHtml: '<p>A test product</p>',
  status: 'ACTIVE',
  tags: ['test', 'sample'],
  variants: {
    nodes: [
      {
        id: 'gid://shopify/ProductVariant/456',
        sku: 'TEST-SKU-001',
        title: 'Default Title',
        price: '29.99',
        compareAtPrice: '39.99',
        weight: 500,
        inventoryQuantity: 100,
      },
    ],
  },
  createdAt: '2024-01-15T10:00:00Z',
  updatedAt: '2024-01-20T12:00:00Z',
};

const mockOrderNode = {
  id: 'gid://shopify/Order/789',
  name: '#1001',
  displayFulfillmentStatus: 'UNFULFILLED',
  displayFinancialStatus: 'PAID',
  email: 'customer@example.com',
  phone: null,
  createdAt: '2024-01-15T10:00:00Z',
  updatedAt: '2024-01-15T10:00:00Z',
  totalPriceSet: {
    shopMoney: {amount: '59.98', currencyCode: 'USD'},
  },
  lineItems: {
    nodes: [
      {
        id: 'gid://shopify/LineItem/111',
        title: 'Test Product',
        quantity: 2,
        originalUnitPriceSet: {
          shopMoney: {amount: '29.99', currencyCode: 'USD'},
        },
        variant: {
          id: 'gid://shopify/ProductVariant/456',
          sku: 'TEST-SKU-001',
        },
      },
    ],
  },
  shippingAddress: {
    firstName: 'John',
    lastName: 'Doe',
    address1: '123 Main St',
    city: 'San Francisco',
    country: 'US',
    zip: '94102',
  },
};

const server = setupServer(
  http.post(GRAPHQL_URL, async ({request}) => {
    const body = (await request.json()) as {query: string; variables: Record<string, unknown>};
    const query = body.query ?? '';

    // Products query
    if (query.includes('GetProducts')) {
      return HttpResponse.json({
        data: {
          products: {
            pageInfo: {hasNextPage: false, endCursor: null},
            nodes: [mockProductNode],
          },
        },
      });
    }

    // Single product query
    if (query.includes('GetProduct')) {
      const id = body.variables['id'] as string;
      if (id === 'gid://shopify/Product/999') {
        return HttpResponse.json({data: {product: null}});
      }
      return HttpResponse.json({data: {product: mockProductNode}});
    }

    // Orders query
    if (query.includes('GetOrders')) {
      return HttpResponse.json({
        data: {
          orders: {
            pageInfo: {hasNextPage: false, endCursor: null},
            nodes: [mockOrderNode],
          },
        },
      });
    }

    // UpsertProduct mutation
    if (query.includes('UpsertProduct')) {
      return HttpResponse.json({
        data: {
          productCreate: {
            product: {
              id: 'gid://shopify/Product/999',
              title: 'New Product',
              status: 'ACTIVE',
            },
            userErrors: [],
          },
        },
      });
    }

    return HttpResponse.json({errors: [{message: 'Unknown query'}]}, {status: 400});
  }),
);

beforeAll(() => server.listen({onUnhandledRequest: 'error'}));
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => server.close());

describe('ShopifyAdapter', () => {
  describe('listProducts', () => {
    it('returns mapped products from Shopify', async () => {
      const config = loadShopifyConfig();
      const adapter = new ShopifyAdapter(config);

      const products = await adapter.listProducts();

      expect(products).toHaveLength(1);
      const p = products[0]!;
      expect(p.id).toBe('123');
      expect(p.externalId).toBe('gid://shopify/Product/123');
      expect(p.source).toBe('shopify');
      expect(p.title).toBe('Test Product');
      expect(p.status).toBe('active');
      expect(p.sku).toBe('TEST-SKU-001');
      expect(p.tags).toEqual(['test', 'sample']);
    });

    it('maps variant prices to minor units (cents)', async () => {
      const config = loadShopifyConfig();
      const adapter = new ShopifyAdapter(config);

      const products = await adapter.listProducts();
      const variant = products[0]!.variants[0]!;

      expect(variant.price).toBe(2999); // "29.99" → 2999
      expect(variant.compareAtPrice).toBe(3999); // "39.99" → 3999
      expect(variant.sku).toBe('TEST-SKU-001');
      expect(variant.inventoryQuantity).toBe(100);
    });

    it('maps variant IDs correctly', async () => {
      const config = loadShopifyConfig();
      const adapter = new ShopifyAdapter(config);

      const products = await adapter.listProducts();
      const variant = products[0]!.variants[0]!;

      expect(variant.id).toBe('456');
      expect(variant.externalId).toBe('gid://shopify/ProductVariant/456');
    });
  });

  describe('getProduct', () => {
    it('returns a mapped product when found', async () => {
      const config = loadShopifyConfig();
      const adapter = new ShopifyAdapter(config);

      const product = await adapter.getProduct('123');

      expect(product).not.toBeNull();
      expect(product!.id).toBe('123');
      expect(product!.title).toBe('Test Product');
    });

    it('returns null when product is not found', async () => {
      const config = loadShopifyConfig();
      const adapter = new ShopifyAdapter(config);

      const product = await adapter.getProduct('999');

      expect(product).toBeNull();
    });

    it('accepts full GID format', async () => {
      const config = loadShopifyConfig();
      const adapter = new ShopifyAdapter(config);

      const product = await adapter.getProduct('gid://shopify/Product/123');

      expect(product).not.toBeNull();
      expect(product!.id).toBe('123');
    });
  });

  describe('upsertProduct', () => {
    it('creates a product and returns with shopify externalId', async () => {
      const config = loadShopifyConfig();
      const adapter = new ShopifyAdapter(config);

      const productToUpsert = {
        id: 'local-id',
        sku: 'NEW-SKU-001',
        title: 'New Product',
        description: '<p>Description</p>',
        status: 'active' as const,
        variants: [
          {
            id: 'v1',
            sku: 'NEW-SKU-001',
            title: 'Default',
            price: 1999,
            inventoryQuantity: 50,
          },
        ],
        tags: ['new'],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const result = await adapter.upsertProduct(productToUpsert);

      expect(result.externalId).toBe('gid://shopify/Product/999');
      expect(result.source).toBe('shopify');
    });

    it('throws AdapterError on userErrors from Shopify', async () => {
      server.use(
        http.post(GRAPHQL_URL, () => {
          return HttpResponse.json({
            data: {
              productCreate: {
                product: null,
                userErrors: [{field: ['title'], message: 'Title is too long'}],
              },
            },
          });
        }),
      );

      const config = loadShopifyConfig();
      const adapter = new ShopifyAdapter(config);

      await expect(
        adapter.upsertProduct({
          id: 'x',
          sku: 'X',
          title: 'X'.repeat(300),
          status: 'active',
          variants: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      ).rejects.toThrow('Product upsert failed');
    });
  });

  describe('listOrders', () => {
    it('returns mapped orders from Shopify', async () => {
      const config = loadShopifyConfig();
      const adapter = new ShopifyAdapter(config);

      const orders = await adapter.listOrders();

      expect(orders).toHaveLength(1);
      const o = orders[0]!;
      expect(o.id).toBe('789');
      expect(o.externalId).toBe('gid://shopify/Order/789');
      expect(o.source).toBe('shopify');
      expect(o.status).toBe('confirmed');
      expect(o.currency).toBe('USD');
      expect(o.totalPrice).toBe(5998); // "59.98" → 5998
    });

    it('maps order customer correctly', async () => {
      const config = loadShopifyConfig();
      const adapter = new ShopifyAdapter(config);

      const orders = await adapter.listOrders();
      const customer = orders[0]!.customer;

      expect(customer.email).toBe('customer@example.com');
      expect(customer.firstName).toBe('John');
      expect(customer.lastName).toBe('Doe');
    });

    it('maps order line items correctly', async () => {
      const config = loadShopifyConfig();
      const adapter = new ShopifyAdapter(config);

      const orders = await adapter.listOrders();
      const lineItem = orders[0]!.lineItems[0]!;

      expect(lineItem.sku).toBe('TEST-SKU-001');
      expect(lineItem.quantity).toBe(2);
      expect(lineItem.unitPrice).toBe(2999); // "29.99" → 2999
      expect(lineItem.totalPrice).toBe(5998); // 2999 * 2
    });
  });

  describe('retry on rate limit (429)', () => {
    it('retries and succeeds after a 429 response', async () => {
      let callCount = 0;

      server.use(
        http.post(GRAPHQL_URL, () => {
          callCount++;
          if (callCount === 1) {
            return new HttpResponse(null, {status: 429, statusText: 'Too Many Requests'});
          }
          return HttpResponse.json({
            data: {
              products: {
                pageInfo: {hasNextPage: false, endCursor: null},
                nodes: [mockProductNode],
              },
            },
          });
        }),
      );

      const config = loadShopifyConfig();
      const adapter = new ShopifyAdapter(config);

      const products = await adapter.listProducts();

      expect(callCount).toBe(2);
      expect(products).toHaveLength(1);
    });

    it('throws RateLimitError after max retries', async () => {
      server.use(
        http.post(GRAPHQL_URL, () => {
          return new HttpResponse(null, {status: 429, statusText: 'Too Many Requests'});
        }),
      );

      const config = loadShopifyConfig();
      const adapter = new ShopifyAdapter(config);

      await expect(adapter.listProducts()).rejects.toThrow('Rate limit exceeded');
    }, 15000); // Allow time for retries
  });

  describe('GraphQL errors', () => {
    it('throws AdapterError when response contains GraphQL errors', async () => {
      server.use(
        http.post(GRAPHQL_URL, () => {
          return HttpResponse.json({
            errors: [{message: 'Field does not exist on type', locations: [], path: []}],
          });
        }),
      );

      const config = loadShopifyConfig();
      const adapter = new ShopifyAdapter(config);

      await expect(adapter.listProducts()).rejects.toThrow('GraphQL errors');
    });

    it('throws AdapterError on HTTP 500 error', async () => {
      server.use(
        http.post(GRAPHQL_URL, () => {
          return new HttpResponse(null, {status: 500, statusText: 'Internal Server Error'});
        }),
      );

      const config = loadShopifyConfig();
      const adapter = new ShopifyAdapter(config);

      await expect(adapter.listProducts()).rejects.toThrow('HTTP 500');
    });
  });

  describe('source property', () => {
    it('has source === shopify', () => {
      const config = loadShopifyConfig();
      const adapter = new ShopifyAdapter(config);
      expect(adapter.source).toBe('shopify');
    });
  });
});

describe('loadShopifyConfig', () => {
  it('returns config with correct values', () => {
    const config = loadShopifyConfig();
    expect(config.store).toBe('test-store.myshopify.com');
    expect(config.accessToken).toBe('test-token-abc123');
    expect(config.apiVersion).toBe('2024-01');
  });
});
