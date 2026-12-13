import 'server-only';
import { serverEnv } from './env';
import { publicEnv } from './public-env';

// The public site's own address (PUB-N-005): canonical links, the sitemap, robots.txt, llms.txt
// and share images. NEXT_PUBLIC_SITE_URL when set; on Vercel, the project's production address
// (VERCEL_PROJECT_PRODUCTION_URL, which Vercel sets at build and run time, so a preview's
// canonical links still point at production); else local development.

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

export const SITE_URL = siteUrlFrom({
  NEXT_PUBLIC_SITE_URL: publicEnv.NEXT_PUBLIC_SITE_URL,
  VERCEL_PROJECT_PRODUCTION_URL: serverEnv.VERCEL_PROJECT_PRODUCTION_URL,
});

/** An absolute address on the site, for a path such as `/help`. */
export function siteHref(path: string): string {
  return new URL(path, SITE_URL).toString();
}
