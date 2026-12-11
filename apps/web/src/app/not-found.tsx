import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('notFound');
  return { title: t('title') };
}

// Every unknown path (spec 4.3, journey 15).
export default async function NotFound() {
  const t = await getTranslations('notFound');
  return (
    <main id="main" className="mx-auto max-w-prose px-4 py-16">
      <h1 className="font-display text-4xl font-extrabold tracking-tight text-balance">
        {t('title')}
      </h1>
      <p className="mt-4 text-pretty">{t('body')}</p>
      <p className="mt-6">
        <Link href="/" className="font-semibold underline underline-offset-4">
          {t('home')}
        </Link>
      </p>
    </main>
  );
}
