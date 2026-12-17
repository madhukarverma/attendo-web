// The public site's own address (PUB-N-005), from the environment it is given. A pure function
// with no `server-only` guard, so next.config.ts can read it at build time for the CORS header
// (SEC-S-017) as site-url.ts does at run time. NEXT_PUBLIC_SITE_URL when set; on Vercel, the
// project's production address (VERCEL_PROJECT_PRODUCTION_URL, which Vercel sets at build and run
// time, so a preview's canonical links still point at production); else local development.

export interface SiteUrlEnv {
  NEXT_PUBLIC_SITE_URL?: string | undefined;
  VERCEL_PROJECT_PRODUCTION_URL?: string | undefined;
}

export function siteUrlFrom(env: SiteUrlEnv): URL {
  const configured = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return new URL(new URL(configured).origin);
  const production = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (production) return new URL(`https://${production}`);
  return new URL('http://localhost:3000');
}
