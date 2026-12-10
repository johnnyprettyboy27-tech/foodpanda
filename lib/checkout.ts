import 'server-only';
import type { NextRequest } from 'next/server';

/**
 * Return the trusted origin used for Stripe redirects. Production requires an
 * explicit HTTPS APP_URL; development may use the current request origin.
 */
export function getCheckoutOrigin(request: NextRequest): string | null {
  const configuredOrigin = process.env.APP_URL?.trim();
  if (!configuredOrigin) {
    // Never derive a payment redirect from an untrusted Host header in prod.
    return process.env.NODE_ENV === 'production' ? null : request.nextUrl.origin;
  }

  try {
    const url = new URL(configuredOrigin);
    const isLocalhost = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (
      url.username ||
      url.password ||
      url.pathname !== '/' ||
      url.search ||
      url.hash ||
      (process.env.NODE_ENV === 'production' && url.protocol !== 'https:') ||
      (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLocalhost))
    ) {
      return null;
    }
    return url.origin;
  } catch {
    return null;
  }
}
