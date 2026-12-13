import 'server-only';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';

// The public pages' header: the wordmark (9.7: "attendo" in lower case, live text) back to `/`,
// and Sign in.

export async function SiteHeader() {
  const t = await getTranslations('publicSite.header');
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
      <Link href="/" className="landing-wordmark font-display" aria-label={t('home')}>
        attendo
      </Link>
      <Link href="/sign-in" className="ui-button ui-button--ghost ui-button--sm">
        <span className="ui-button__label">{t('signIn')}</span>
      </Link>
    </header>
  );
}
