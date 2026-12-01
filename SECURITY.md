# Security

## Supported versions

Only the latest version on `main` is actively maintained and receives security fixes.

## Reporting a vulnerability

Please do **not** open a public GitLab issue for security vulnerabilities.

Report vulnerabilities by email to the repository maintainer. You can find the contact address in the GitLab project's members page. We aim to acknowledge reports within 48 hours and to provide a fix or mitigation within 14 days for confirmed issues.

## Security considerations

### Webhook verification

All incoming webhooks are verified with **HMAC-SHA256** using `crypto.timingSafeEqual` before any payload is processed. Requests with invalid or missing signatures return 401 immediately. See [ADR-004](docs/adr/004-hmac-webhook-verification.md) for details.

### Admin authentication

Admin endpoints (`POST /sync/*`, `GET /sync/events`) require a Bearer token. The comparison uses `crypto.timingSafeEqual` to prevent timing attacks that could leak the token.

### Rate limiting

The API enforces 100 requests per minute per IP address. Exceeding the limit returns 429. Rate limiting is disabled in the test environment.

### Sensitive field redaction

The Pino logger is configured to redact the following fields from all log output: `authorization`, `password`, `accessToken`, `secret`, `cardNumber`. They are replaced with `[Redacted]`.

## Environment variables that must be kept secret

The following values in `.env` must never be committed, logged, or exposed in error responses:

- `SHOPIFY_ACCESS_TOKEN`
- `SHOPIFY_WEBHOOK_SECRET`
- `WOOCOMMERCE_CONSUMER_SECRET`
- `WOOCOMMERCE_WEBHOOK_SECRET`
- `ADMIN_API_KEY`
- `DATABASE_URL` / `DATABASE_URL_TEST`

Use a secrets manager (Vault, Doppler, or platform-native secrets) in production — never plain environment variables in a container registry or CI configuration visible to all team members.
