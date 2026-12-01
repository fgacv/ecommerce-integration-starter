# ADR-004: HMAC-SHA256 with timingSafeEqual for Webhook Verification

**Date**: 2026-12-01
**Status**: Accepted

## Context

Both Shopify and WooCommerce sign their webhook payloads with HMAC-SHA256. Without signature verification, any party that discovers a webhook URL can inject arbitrary payloads. Standard string comparison (`===`) is vulnerable to timing attacks that can leak the secret byte by byte.

## Decision

Verify all incoming webhooks using **HMAC-SHA256** with `crypto.timingSafeEqual` for the final comparison.

- Shopify: computes `HMAC-SHA256(rawBody, SHOPIFY_WEBHOOK_SECRET)` and compares against the `X-Shopify-Hmac-Sha256` header (base64)
- WooCommerce: same algorithm, secret from `WOOCOMMERCE_WEBHOOK_SECRET`, header `X-WC-Webhook-Signature`
- Fastify's `addContentTypeParser` captures the raw request body as `Buffer` and attaches it to the request object before JSON parsing; the route handler reads `request.rawBody`
- Requests that fail verification return **401** immediately, before any payload parsing

## Consequences

- Raw body must be captured before Fastify parses JSON — the content-type parser runs first
- Using `timingSafeEqual` requires both buffers to be the same length; a length mismatch must be detected and treated as a failure without calling `timingSafeEqual`
- The webhook secrets (`SHOPIFY_WEBHOOK_SECRET`, `WOOCOMMERCE_WEBHOOK_SECRET`) must never be logged or included in error responses
