import type { MetadataRoute } from 'next';
import { PUBLIC_PAGES } from '../features/public-site';
import { siteHref } from '../lib/site-url';

// sitemap.xml (PUB-N-006): the public pages only.
export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_PAGES.map((page) => ({
    url: siteHref(page.path),
    changeFrequency: 'monthly',
    priority: page.path === '/' ? 1 : 0.6,
  }));
}
