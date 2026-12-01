import {describe, it, expect} from 'vitest';
import {createHmac} from 'crypto';
import {
  verifyShopifyWebhook,
  verifyWooCommerceWebhook,
} from '../../../../src/api/middleware/webhook-verify.js';

const SECRET = 'test-webhook-secret';

function makeShopifySignature(body: Buffer, secret: string): string {
  return createHmac('sha256', secret).update(body).digest('base64');
}

// WooCommerce uses the same algorithm
const makeWooSignature = makeShopifySignature;

describe('verifyShopifyWebhook', () => {
  it('returns true for a valid signature', () => {
    const body = Buffer.from(JSON.stringify({id: 1, event: 'orders/create'}));
    const sig = makeShopifySignature(body, SECRET);
    expect(verifyShopifyWebhook(body, sig, SECRET)).toBe(true);
  });

  it('returns false for an invalid signature', () => {
    const body = Buffer.from(JSON.stringify({id: 1}));
    expect(verifyShopifyWebhook(body, 'invalidsignature', SECRET)).toBe(false);
  });

  it('returns false when the body has been tampered with', () => {
    const original = Buffer.from(JSON.stringify({id: 1}));
    const tampered = Buffer.from(JSON.stringify({id: 2}));
    const sig = makeShopifySignature(original, SECRET);
    expect(verifyShopifyWebhook(tampered, sig, SECRET)).toBe(false);
  });

  it('returns false when signature has different length (timing-safe path)', () => {
    const body = Buffer.from('{}');
    // A base64 string of different decoded length → lengths differ
    const shortSig = Buffer.from('abc').toString('base64'); // 3 bytes
    expect(verifyShopifyWebhook(body, shortSig, SECRET)).toBe(false);
  });

  it('returns false for an empty signature', () => {
    const body = Buffer.from('{}');
    expect(verifyShopifyWebhook(body, '', SECRET)).toBe(false);
  });

  it('returns false when wrong secret is used', () => {
    const body = Buffer.from(JSON.stringify({id: 42}));
    const sig = makeShopifySignature(body, 'other-secret');
    expect(verifyShopifyWebhook(body, sig, SECRET)).toBe(false);
  });
});

describe('verifyWooCommerceWebhook', () => {
  it('returns true for a valid signature', () => {
    const body = Buffer.from(JSON.stringify({id: 10, status: 'completed'}));
    const sig = makeWooSignature(body, SECRET);
    expect(verifyWooCommerceWebhook(body, sig, SECRET)).toBe(true);
  });

  it('returns false for an invalid signature', () => {
    const body = Buffer.from('{"id":10}');
    expect(verifyWooCommerceWebhook(body, 'badsig==', SECRET)).toBe(false);
  });

  it('returns false when the body has been tampered with', () => {
    const original = Buffer.from('{"id":10}');
    const tampered = Buffer.from('{"id":99}');
    const sig = makeWooSignature(original, SECRET);
    expect(verifyWooCommerceWebhook(tampered, sig, SECRET)).toBe(false);
  });

  it('returns false for different-length signature (timing-safe path)', () => {
    const body = Buffer.from('{}');
    const shortSig = Buffer.from('x').toString('base64'); // 1 byte
    expect(verifyWooCommerceWebhook(body, shortSig, SECRET)).toBe(false);
  });
});
