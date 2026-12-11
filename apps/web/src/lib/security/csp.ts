// SEC-S-028 and ADR-0023: two content security policies.
// - Dynamic pages (/app, /console, auth screens) get a per-request nonce from the proxy, with
//   'strict-dynamic', so only scripts Next.js marks with the nonce (and what they load) run.
// - Pre-rendered public pages can't carry a nonce, so they allow 'self' and inline scripts; they
//   render no user content.
// Both list the same outside hosts: Supabase, Sentry, Vercel Analytics and Turnstile.

const TURNSTILE = 'https://challenges.cloudflare.com';
const VERCEL_ANALYTICS = 'https://va.vercel-scripts.com';
const SENTRY = [
  'https://*.ingest.sentry.io',
  'https://*.ingest.us.sentry.io',
  'https://*.ingest.de.sentry.io',
];

export interface CspOptions {
  /** A fresh nonce for a dynamic page; leave it out for the static policy. */
  nonce?: string;
  /** NEXT_PUBLIC_SUPABASE_URL: its origin is allowed for API calls, Realtime and images. */
  supabaseUrl: string;
  /** `next dev` needs eval for React's debugging. Never true in a production build. */
  dev?: boolean;
}

export function buildCsp({ nonce, supabaseUrl, dev = false }: CspOptions): string {
  const supabase = new URL(supabaseUrl);
  const supabaseRealtime = `${supabase.protocol === 'https:' ? 'wss:' : 'ws:'}//${supabase.host}`;

  const scriptSrc = nonce
    ? ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", TURNSTILE, VERCEL_ANALYTICS]
    : ["'self'", "'unsafe-inline'", TURNSTILE, VERCEL_ANALYTICS];
  if (dev) scriptSrc.push("'unsafe-eval'");

  const directives: [string, string[]][] = [
    ['default-src', ["'self'"]],
    ['script-src', scriptSrc],
    ['style-src', ["'self'", "'unsafe-inline'"]],
    ['img-src', ["'self'", 'data:', 'blob:', supabase.origin]],
    ['font-src', ["'self'"]],
    [
      'connect-src',
      ["'self'", supabase.origin, supabaseRealtime, ...SENTRY, TURNSTILE, VERCEL_ANALYTICS],
    ],
    ['frame-src', [TURNSTILE]],
    ['worker-src', ["'self'", 'blob:']],
    ['manifest-src', ["'self'"]],
    ['object-src', ["'none'"]],
    ['base-uri', ["'self'"]],
    ['form-action', ["'self'"]],
    ['frame-ancestors', ["'none'"]],
  ];
  return directives.map(([name, sources]) => `${name} ${sources.join(' ')}`).join('; ');
}

/** 128 random bits, base64: a new one for every request to a dynamic page. */
export function createNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}
