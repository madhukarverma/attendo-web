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
 * SEC-S-017: no other site may read a page. Vercel's CDN answers pre-rendered pages and static
 * files with `Access-Control-Allow-Origin: *` unless the app names an origin, so pages and files
 * name the site's own. Route handlers are left out: the API sends none (same-origin only), and
 * the calendar feed, the spec's one exception, will answer any origin itself (Stage 3).
 */
export function corsRule(siteOrigin: string) {
  return {
    source: '/:path((?!api/).*)',
    headers: [{ key: 'Access-Control-Allow-Origin', value: siteOrigin }],
  };
}
