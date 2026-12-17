// SEC-S-028: the headers every response carries, set in next.config.ts. The content security
// policy is set per request by the proxy instead (csp.ts), because dynamic pages need a nonce.
export const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  // Older browsers ignore frame-ancestors; this says the same to them.
  { key: 'X-Frame-Options', value: 'DENY' },
] as const;

/**
 * SEC-S-017: no other site may read a response. Vercel's CDN answers pre-rendered pages and
 * static files with `Access-Control-Allow-Origin: *` unless the app names an origin, so every
 * route names the site's own, the API included (same-origin only). The calendar feed, the spec's
 * one exception, is left out: it will answer any origin itself (GET, no credentials, Stage 3).
 */
export function corsRule(siteOrigin: string) {
  return {
    source: '/:path((?!api/ical/).*)',
    headers: [{ key: 'Access-Control-Allow-Origin', value: siteOrigin }],
  };
}
