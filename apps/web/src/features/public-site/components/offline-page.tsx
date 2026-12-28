import 'server-only';
import { Mascot } from '@attendo/ui/components/mascot';
import { getTranslations } from 'next-intl/server';
import { TryAgain } from './try-again';

// What the service worker answers with when a page can't be fetched and it has no copy of it (spec
// 4.8, 9.12), at the address of that page: what happened, and what works meanwhile.

export async function OfflinePage() {
  const [t, common] = await Promise.all([
    getTranslations('publicSite.offline'),
    getTranslations('common'),
  ]);
  return (
    <main id="main" className="mx-auto flex max-w-prose flex-col items-start gap-4 px-4 py-16">
      <Mascot kind="phosphate" mood="sad" size={96} />
      <h1 className="font-display text-h1">{t('title')}</h1>
      <p className="text-ink-2">{t('text')}</p>
      <p className="text-ink-2">{t('app')}</p>
      <div className="flex flex-wrap gap-3">
        <TryAgain label={common('retry')} />
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- A full load: the service worker answers it, while <Link> would ask the server first. */}
        <a href="/app/classes" className="ui-button ui-button--secondary">
          <span className="ui-button__label">{t('classes')}</span>
        </a>
      </div>
    </main>
  );
}
