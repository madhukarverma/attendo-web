import type { MetadataRoute } from 'next';
import { AI_CRAWLERS, PRIVATE_PATHS } from '../features/public-site';
import { siteHref } from '../lib/site-url';

// robots.txt (PUB-N-006): the public pages are open to every crawler, AI crawlers named
// (GPTBot, ClaudeBot, PerplexityBot, Google-Extended); the app, console, API, auth screens and
// test pages are not.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: [...PRIVATE_PATHS] },
      { userAgent: [...AI_CRAWLERS], allow: '/', disallow: [...PRIVATE_PATHS] },
    ],
    sitemap: siteHref('/sitemap.xml'),
  };
}
