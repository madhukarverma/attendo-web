import 'server-only';
import { Mascot } from '@attendo/ui/components/mascot';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';

// The 404 page (PUB-F-002, journey 15): Phosphate, sad, "This page doesn't exist", and the way
// to Home and Help.

export async function NotFoundScreen() {
  const t = await getTranslations('notFound');
  return (
    <main id="main" className="mx-auto flex max-w-prose flex-col items-start gap-4 px-4 py-16">
      <Mascot kind="phosphate" mood="sad" size={96} />
      <h1 className="font-display text-h1">{t('title')}</h1>
      <p className="text-ink-2">{t('body')}</p>
      <div className="flex flex-wrap gap-3">
        <Link href="/" className="ui-button ui-button--primary">
          <span className="ui-button__label">{t('home')}</span>
        </Link>
        <Link href="/help" className="ui-button ui-button--secondary">
          <span className="ui-button__label">{t('help')}</span>
        </Link>
      </div>
    </main>
  );
}
