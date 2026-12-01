import {createHmac, randomBytes} from 'crypto';

export function generateOAuthSignature(
  method: string,
  url: string,
  params: Record<string, string>,
  consumerSecret: string,
): string {
  // 1. Collect all parameters, sort them
  const sortedParams = Object.entries(params)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');

  // 2. Build base string
  const baseString = [
    method.toUpperCase(),
    encodeURIComponent(url),
    encodeURIComponent(sortedParams),
  ].join('&');

  // 3. Sign with HMAC-SHA256
  const signingKey = `${encodeURIComponent(consumerSecret)}&`;
  return createHmac('sha256', signingKey).update(baseString).digest('base64');
}

export function buildOAuthHeader(
  method: string,
  url: string,
  consumerKey: string,
  consumerSecret: string,
  extraParams: Record<string, string> = {},
): string {
  const oauthParams: Record<string, string> = {
    oauth_consumer_key: consumerKey,
    oauth_nonce: randomBytes(16).toString('hex'),
    oauth_signature_method: 'HMAC-SHA256',
    oauth_timestamp: String(Math.floor(Date.now() / 1000)),
    oauth_version: '1.0',
  };

  const allParams: Record<string, string> = {...oauthParams, ...extraParams};
  const signature = generateOAuthSignature(method, url, allParams, consumerSecret);
  oauthParams['oauth_signature'] = signature;

  const headerValue = Object.entries(oauthParams)
    .map(([k, v]) => `${encodeURIComponent(k)}="${encodeURIComponent(v)}"`)
    .join(', ');

  return `OAuth ${headerValue}`;
}
