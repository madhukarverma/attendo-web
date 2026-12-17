import 'server-only';
import { serverEnv } from './env';
import { publicEnv } from './public-env';
import { siteUrlFrom } from './site-origin';

// The public site's own address (PUB-N-005): canonical links, the sitemap, robots.txt, llms.txt
// and share images. site-origin.ts says which variable wins.

export const SITE_URL = siteUrlFrom({
  NEXT_PUBLIC_SITE_URL: publicEnv.NEXT_PUBLIC_SITE_URL,
  VERCEL_PROJECT_PRODUCTION_URL: serverEnv.VERCEL_PROJECT_PRODUCTION_URL,
});

/** An absolute address on the site, for a path such as `/help`. */
export function siteHref(path: string): string {
  return new URL(path, SITE_URL).toString();
}
