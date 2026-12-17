import 'server-only';
import { Mascot } from '@attendo/ui/components/mascot';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';

// `/about` (PUB-F-002): what Attendo is, who it's for, what it promises and what it isn't (spec
// 1.1 to 1.3). The story of who builds it and why is the Owner's copy (19.3); until it arrives,
// its section says so.

const SECTIONS = ['who', 'promise', 'official', 'story'] as const;

export async function AboutPage() {
  const t = await getTranslations('publicSite.about');
  return (
    <main id="main" className="mx-auto max-w-3xl px-4 py-12 md:py-16">
      <Mascot kind="pentose" size={96} />
      <h1 className="mt-6 font-display text-h1">{t('title')}</h1>
      <p className="mt-4 max-w-[52ch] text-ink-2">{t('lead')}</p>
      {SECTIONS.map((key) => (
        <section key={key} aria-labelledby={`about-${key}`} className="mt-12">
          <h2 id={`about-${key}`} className="font-display text-h2">
            {t(`${key}.title`)}
          </h2>
          <p className="mt-3 max-w-[52ch] text-ink-2">{t(`${key}.text`)}</p>
          {key === 'promise' && (
            <p className="mt-3">
              <Link href="/privacy" className="font-semibold underline underline-offset-4">
                {t('promise.link')}
              </Link>
            </p>
          )}
        </section>
      ))}
    </main>
  );
}
