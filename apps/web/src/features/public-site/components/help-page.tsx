import 'server-only';
import type { Route } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { siteHref } from '../../../lib/site-url';
import { helpContent, helpQuestions } from '../help-content';
import { faqStructuredData } from '../structured-data';
import { HelpCenter } from './help-center';
import { JsonLd } from './json-ld';

// `/help` (PUB-F-002): at least 12 questions from the 8.x behaviours, grouped by topic, with a
// search box; then every error code in use, each linking to its own page. The questions also go
// out as FAQPage JSON-LD (PUB-N-004). Static HTML; the search box is the page's only script.

function errorHelpPath(code: string): Route {
  return `/help/errors/${code}` as Route;
}

export async function HelpPage() {
  const [t, content] = await Promise.all([getTranslations('publicSite.help'), helpContent()]);
  return (
    <main id="main" className="mx-auto max-w-3xl px-4 py-12 md:py-16">
      <JsonLd data={faqStructuredData(new URL(siteHref('/help')), helpQuestions(content))} />
      <h1 className="font-display text-h1">{t('title')}</h1>
      <p className="mt-4 max-w-[60ch] text-ink-2">{t('lead')}</p>
      <HelpCenter
        topics={content.topics}
        copy={{
          label: t('search.label'),
          // The ICU plural resolved here for every possible number of matches (spec 4.7).
          matches: Array.from({ length: helpQuestions(content).length + 1 }, (_, count) =>
            t('search.matches', { count }),
          ),
        }}
      />
      <section aria-labelledby="help-errors" className="mt-16">
        <h2 id="help-errors" className="font-display text-h2">
          {t('errors.title')}
        </h2>
        <p className="mt-3 max-w-[60ch] text-ink-2">{t('errors.text')}</p>
        <ul className="mt-6 flex flex-col gap-4">
          {content.errors.map(({ code, message }) => (
            <li key={code} className="flex flex-col gap-1">
              <Link
                href={errorHelpPath(code)}
                className="font-semibold underline underline-offset-4"
              >
                {code}
              </Link>
              <span className="text-ink-2">{message}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
