import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque } from 'next/font/google';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { SentryLoader } from './_components/sentry-loader';
import './globals.css';

// Display face (spec 9.3): self-hosted by next/font at build time, with a metric-adjusted
// fallback so the swap doesn't shift the layout.
const display = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['700', '800'],
  display: 'swap',
  adjustFontFallback: true,
  variable: '--font-bricolage',
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('common');
  return {
    title: { template: t('titleTemplate'), default: t('appName') },
    description: t('description'),
    applicationName: t('appName'),
  };
}

// Themes follow the device until the appearance setting exists (SET-F-010, Stage 1).
export const viewport: Viewport = { colorScheme: 'light dark' };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations('common');
  return (
    <html lang="en-IN" className={display.variable}>
      <body>
        <a href="#main" className="skip-link">
          {t('skipToContent')}
        </a>
        {children}
        <SentryLoader />
      </body>
    </html>
  );
}
