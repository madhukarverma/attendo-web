// The public pages that search engines and AI crawlers may list (PUB-F-001, PUB-F-002): one
// entry each, with its address and the share image in public/og/. The sitemap, llms.txt, each
// page's metadata and the tests read this list. /offline and the error-code pages stay out.

export const PUBLIC_PAGES = [
  { key: 'home', path: '/' },
  { key: 'about', path: '/about' },
  { key: 'help', path: '/help' },
  { key: 'privacy', path: '/privacy' },
  { key: 'terms', path: '/terms' },
  { key: 'changelog', path: '/changelog' },
] as const;

export type PublicPage = (typeof PUBLIC_PAGES)[number];
export type PublicPageKey = PublicPage['key'];

export function publicPage(key: PublicPageKey): PublicPage {
  const page = PUBLIC_PAGES.find((candidate) => candidate.key === key);
  if (page === undefined) throw new Error(`No public page ${key}`);
  return page;
}

/** The 1200 by 630 share image of a page (PUB-N-003). */
export function ogImagePath(key: PublicPageKey): string {
  return `/og/${key}.png`;
}

/**
 * What crawlers may not open (PUB-N-006): the app, console, API, auth flows and test pages. Rules
 * match by prefix, so a folder ends in "/" and its own address in "$": "/app" alone would also
 * close /apple-icon.png.
 */
export const PRIVATE_PATHS = [
  '/app$',
  '/app/',
  '/console',
  '/api/',
  '/e2e/',
  '/onboarding',
  '/welcome',
  '/auth/',
] as const;

/** AI crawlers named in robots.txt, so the public pages are open to them (PUB-N-006). */
export const AI_CRAWLERS = ['GPTBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended'] as const;
