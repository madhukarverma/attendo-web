import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('common');
  return { title: { absolute: t('appName') } };
}

// The landing page (PUB, Stage 1). Stage 0 shows only the name and one line.
export default async function HomePage() {
  const t = await getTranslations('publicSite.home');
  return (
    <main id="main" className="mx-auto max-w-prose px-4 py-16">
      <h1 className="font-display text-display">{t('title')}</h1>
      <p className="mt-6 text-ink-2">{t('lead')}</p>
    </main>
  );
}
