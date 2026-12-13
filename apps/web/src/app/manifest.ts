import type { MetadataRoute } from 'next';
import { getTranslations } from 'next-intl/server';

// manifest.webmanifest (PUB-N-008, DS-F-001): the name, the icons (192, 512 and a 512 maskable
// with the face inside the central 80%) and the theme colours (--brand and --paper of the light
// theme as sRGB; seo-files.test.ts checks them against tokens.css).
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const t = await getTranslations('common');
  return {
    name: t('appName'),
    short_name: t('appName'),
    description: t('description'),
    start_url: '/app',
    scope: '/',
    display: 'standalone',
    background_color: '#f8fafd',
    theme_color: '#f9cc21',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      {
        src: '/icons/icon-512-maskable.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
