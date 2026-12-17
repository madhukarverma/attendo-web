import 'server-only';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ogImagePath, publicPage, type PublicPageKey } from './pages';

// A public page's metadata (10.2): its own title ("Attendo · Attendance tracker for students" on
// `/`, "{Page} · Attendo" elsewhere, PUB-N-001), a 120 to 160 character description
// (PUB-N-002), Open Graph and Twitter tags with the page's 1200 by 630 image (PUB-N-003) and a
// canonical link (PUB-N-005). Addresses are relative: the root layout's metadataBase is SITE_URL.

interface PageWords {
  title: string;
  description: string;
  path: string;
  /** The page whose share image it uses: its own, or its parent's (an error page uses help's). */
  image: PublicPageKey;
}

/** The metadata of a page with these words, its own or a subpage of a public page. */
export async function pageMetadata({
  title,
  description,
  path,
  image: imageKey,
}: PageWords): Promise<Metadata> {
  const common = await getTranslations('common');
  const home = path === '/';
  const fullTitle = home ? title : common('titleTemplate').replace('%s', title);
  const image = { url: ogImagePath(imageKey), width: 1200, height: 630, alt: fullTitle };
  return {
    title: home ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: 'website',
      siteName: common('appName'),
      locale: 'en_IN',
      url: path,
      title: fullTitle,
      description,
      images: [image],
    },
    twitter: { card: 'summary_large_image', title: fullTitle, description, images: [image] },
  };
}

export async function publicPageMetadata(key: PublicPageKey): Promise<Metadata> {
  const t = await getTranslations('publicSite');
  return pageMetadata({
    title: t(`${key}.title`),
    description: t(`${key}.description`),
    path: publicPage(key).path,
    image: key,
  });
}
