import {describe, it, expect, beforeAll, afterEach, afterAll} from 'vitest';
import {setupServer} from 'msw/node';
import {http, HttpResponse} from 'msw';

// Set env vars before importing the adapter
process.env['WC_URL'] = 'https://test.example.com';
process.env['WC_CONSUMER_KEY'] = 'ck_test123';
process.env['WC_CONSUMER_SECRET'] = 'cs_test456';

// Import after env vars are set
const {WooCommerceAdapter} = await import(
  '../../../../src/adapters/woocommerce/WooCommerceAdapter.js'
);
const {loadWooConfig} = await import(
  '../../../../src/adapters/woocommerce/config.js'
);

const BASE_URL = 'https://test.example.com/wp-json/wc/v3';

// --- Mock data fixtures ---

const mockWooProduct = {
  id: 1,
  name: 'Test Product',
  slug: 'test-product',
  status: 'publish',
  sku: 'TEST-SKU-001',
  description: 'A test product description',
  short_description: 'Short description',
  price: '29.99',
  regular_price: '39.99',
  sale_price: '29.99',
  tags: [{id: 1, name: 'electronics', slug: 'electronics'}],
  variations: [],
};

const mockWooProductWithVariations = {
  ...mockWooProduct,
  id: 2,
  name: 'Variable Product',
  sku: '',
  variations: [101, 102],
};

const mockWooVariation1 = {
  id: 101,
  sku: 'VAR-SKU-001',
  price: '19.99',
  regular_price: '24.99',
  sale_price: '19.99',
  weight: '0.5',
  stock_quantity: 10,
  attributes: [{id: 1, name: 'Color', option: 'Red'}],
};

const mockWooVariation2 = {
  id: 102,
  sku: 'VAR-SKU-002',
  price: '21.99',
  regular_price: '24.99',
  sale_price: '',
  weight: '0.6',
  stock_quantity: 5,
  attributes: [{id: 1, name: 'Color', option: 'Blue'}],
};

const mockWooOrder = {
  id: 10,
  number: '10',
  status: 'processing',
  currency: 'USD',
  total: '59.98',
  billing: {
    first_name: 'John',
    last_name: 'Doe',
    email: 'john@example.com',
    phone: '555-1234',
    address_1: '123 Main St',
    city: 'New York',
    state: 'NY',
    postcode: '10001',
    country: 'US',
  },
  line_items: [
    {
      id: 1,
      name: 'Test Product',
      quantity: 2,
      total: '59.98',
      sku: 'TEST-SKU-001',
      price: 29.99,
      product_id: 1,
      variation_id: 0,
    },
  ],
  date_created: '2024-01-15T10:00:00',
  date_modified: '2024-01-15T12:00:00',
};

// --- MSW server setup ---

const server = setupServer();

beforeAll(() => server.listen({onUnhandledRequest: 'error'}));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function makeAdapter(): InstanceType<typeof WooCommerceAdapter> {
  const config = loadWooConfig();
  return new WooCommerceAdapter(config);
}

// --- listProducts ---

describe('listProducts', () => {
  it('returns mapped products from a single page', async () => {
    server.use(
      http.get(`${BASE_URL}/products`, () => {
        return HttpResponse.json([mockWooProduct]);
      }),
    );

    const adapter = makeAdapter();
    const products = await adapter.listProducts();

    expect(products).toHaveLength(1);
    expect(products[0]?.id).toBe('1');
    expect(products[0]?.title).toBe('Test Product');
    expect(products[0]?.sku).toBe('TEST-SKU-001');
    expect(products[0]?.source).toBe('woocommerce');
    expect(products[0]?.status).toBe('active');
    expect(products[0]?.tags).toEqual(['electronics']);
    // Price: 29.99 -> 2999 minor units
    expect(products[0]?.variants[0]?.price).toBe(2999);
  });

  it('paginates correctly across two pages', async () => {
    // Build a page of 100 products (PAGE_SIZE) so a second request is made
    const page1 = Array.from({length: 100}, (_, i) => ({
      ...mockWooProduct,
      id: i + 1,
      name: `Product ${i + 1}`,
      sku: `SKU-${i + 1}`,
      variations: [],
    }));
    const page2 = [
      {...mockWooProduct, id: 101, name: 'Product 101', sku: 'SKU-101', variations: []},
    ];

    let callCount = 0;
    server.use(
      http.get(`${BASE_URL}/products`, ({request}) => {
        callCount++;
        const url = new URL(request.url);
        const page = url.searchParams.get('page');
        if (page === '1' || page === null) {
          return HttpResponse.json(page1);
        }
        return HttpResponse.json(page2);
      }),
    );

    const adapter = makeAdapter();
    const products = await adapter.listProducts();

    expect(products).toHaveLength(101);
    expect(callCount).toBe(2);
    expect(products[100]?.id).toBe('101');
  });

  it('fetches variations for products that have them', async () => {
    server.use(
      http.get(`${BASE_URL}/products`, () => {
        return HttpResponse.json([mockWooProductWithVariations]);
      }),
      http.get(`${BASE_URL}/products/2/variations`, () => {
        return HttpResponse.json([mockWooVariation1, mockWooVariation2]);
      }),
    );

    const adapter = makeAdapter();
    const products = await adapter.listProducts();

    expect(products).toHaveLength(1);
    expect(products[0]?.variants).toHaveLength(2);
    expect(products[0]?.variants[0]?.sku).toBe('VAR-SKU-001');
    expect(products[0]?.variants[1]?.sku).toBe('VAR-SKU-002');
    // stock_quantity: 10
    expect(products[0]?.variants[0]?.inventoryQuantity).toBe(10);
  });
});

// --- getProduct ---

describe('getProduct', () => {
  it('returns null on 404', async () => {
    server.use(
      http.get(`${BASE_URL}/products/999`, () => {
        return new HttpResponse(null, {status: 404, statusText: 'Not Found'});
      }),
    );

    const adapter = makeAdapter();
    const product = await adapter.getProduct('999');
    expect(product).toBeNull();
  });

  it('returns mapped product when found', async () => {
    server.use(
      http.get(`${BASE_URL}/products/1`, () => {
        return HttpResponse.json(mockWooProduct);
      }),
    );

    const adapter = makeAdapter();
    const product = await adapter.getProduct('1');

    expect(product).not.toBeNull();
    expect(product?.id).toBe('1');
    expect(product?.title).toBe('Test Product');
    expect(product?.source).toBe('woocommerce');
  });

  it('returns product with mapped variations', async () => {
    server.use(
      http.get(`${BASE_URL}/products/2`, () => {
        return HttpResponse.json(mockWooProductWithVariations);
      }),
      http.get(`${BASE_URL}/products/2/variations`, () => {
        return HttpResponse.json([mockWooVariation1]);
      }),
    );

    const adapter = makeAdapter();
    const product = await adapter.getProduct('2');

    expect(product).not.toBeNull();
    expect(product?.variants).toHaveLength(1);
    expect(product?.variants[0]?.title).toBe('Red');
  });
});

// --- listOrders ---

describe('listOrders', () => {
  it('returns mapped orders', async () => {
    server.use(
      http.get(`${BASE_URL}/orders`, () => {
        return HttpResponse.json([mockWooOrder]);
      }),
    );

    const adapter = makeAdapter();
    const orders = await adapter.listOrders();

    expect(orders).toHaveLength(1);
    expect(orders[0]?.id).toBe('10');
    expect(orders[0]?.source).toBe('woocommerce');
    expect(orders[0]?.status).toBe('processing');
    expect(orders[0]?.customer.email).toBe('john@example.com');
    expect(orders[0]?.customer.firstName).toBe('John');
    expect(orders[0]?.customer.lastName).toBe('Doe');
    expect(orders[0]?.currency).toBe('USD');
    // total: 59.98 -> 5998 minor units
    expect(orders[0]?.totalPrice).toBe(5998);
    expect(orders[0]?.lineItems).toHaveLength(1);
  });

  it('filters by status when option is provided', async () => {
    let capturedStatus: string | null = null;
    server.use(
      http.get(`${BASE_URL}/orders`, ({request}) => {
        const url = new URL(request.url);
        capturedStatus = url.searchParams.get('status');
        return HttpResponse.json([mockWooOrder]);
      }),
    );

    const adapter = makeAdapter();
    await adapter.listOrders({status: 'processing'});

    expect(capturedStatus).toBe('processing');
  });
});

// --- getOrder ---

describe('getOrder', () => {
  it('returns null on 404', async () => {
    server.use(
      http.get(`${BASE_URL}/orders/999`, () => {
        return new HttpResponse(null, {status: 404, statusText: 'Not Found'});
      }),
    );

    const adapter = makeAdapter();
    const order = await adapter.getOrder('999');
    expect(order).toBeNull();
  });

  it('returns mapped order when found', async () => {
    server.use(
      http.get(`${BASE_URL}/orders/10`, () => {
        return HttpResponse.json(mockWooOrder);
      }),
    );

    const adapter = makeAdapter();
    const order = await adapter.getOrder('10');

    expect(order).not.toBeNull();
    expect(order?.id).toBe('10');
    expect(order?.externalId).toBe('10');
    expect(order?.status).toBe('processing');
  });
});

// --- AdapterError on 500 ---

describe('error handling', () => {
  it('throws AdapterError on 500 response from listProducts', async () => {
    server.use(
      http.get(`${BASE_URL}/products`, () => {
        return new HttpResponse(null, {
          status: 500,
          statusText: 'Internal Server Error',
        });
      }),
    );

    const adapter = makeAdapter();
    const {AdapterError} = await import(
      '../../../../src/domain/errors/domain-errors.js'
    );

    await expect(adapter.listProducts()).rejects.toThrow(AdapterError);
  });

  it('throws AdapterError on 500 response from getOrder', async () => {
    server.use(
      http.get(`${BASE_URL}/orders/10`, () => {
        return new HttpResponse(null, {status: 500, statusText: 'Internal Server Error'});
      }),
    );

    const adapter = makeAdapter();
    const {AdapterError} = await import(
      '../../../../src/domain/errors/domain-errors.js'
    );

    await expect(adapter.getOrder('10')).rejects.toThrow(AdapterError);
  });
});

// --- status mapping ---

describe('order status mapping', () => {
  it.each([
    ['pending', 'pending'],
    ['processing', 'processing'],
    ['on-hold', 'pending'],
    ['completed', 'delivered'],
    ['cancelled', 'cancelled'],
    ['refunded', 'cancelled'],
    ['failed', 'cancelled'],
  ])('maps WooCommerce status %s to canonical %s', async (wooStatus, canonicalStatus) => {
    server.use(
      http.get(`${BASE_URL}/orders/1`, () => {
        return HttpResponse.json({...mockWooOrder, id: 1, status: wooStatus});
      }),
    );

    const adapter = makeAdapter();
    const order = await adapter.getOrder('1');
    expect(order?.status).toBe(canonicalStatus);
  });
});
