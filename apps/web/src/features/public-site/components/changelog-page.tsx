import 'server-only';
import { getTranslations } from 'next-intl/server';
import { Fragment } from 'react';
import { readChangelog } from '../changelog';
import { headingId } from '../legal-document';
import { Inline } from './legal-page';

// `/changelog` (PUB-F-002, spec 15.7 step 9): every release in apps/web/CHANGELOG.md, newest
// first, its changes grouped by kind, rendered when the page is built. Plain HTML: no script, and
// the text is never injected as HTML. Before the first release the page says one is coming.

export async function ChangelogPage() {
  const [t, releases] = await Promise.all([
    getTranslations('publicSite.changelog'),
    readChangelog(),
  ]);
  return (
    <main id="main" className="mx-auto max-w-3xl px-4 py-12 md:py-16">
      <h1 className="font-display text-h1">{t('title')}</h1>
      <p className="mt-4 max-w-[60ch] text-ink-2">{releases.length > 0 ? t('lead') : t('none')}</p>
      <div className="max-w-[68ch]">
        {releases.map(({ version, groups }) => {
          const title = t('version', { version });
          return (
            <section key={version} aria-labelledby={headingId(title)}>
              <h2 id={headingId(title)} className="mt-12 font-display text-h2">
                {title}
              </h2>
              {groups.length === 0 ? <p className="mt-3 text-ink-2">{t('quiet')}</p> : null}
              {groups.map(({ kind, changes }) => (
                <Fragment key={kind}>
                  <h3 className="mt-8 font-display text-h3">{t(`kinds.${kind}`)}</h3>
                  <ul className="mt-3 list-disc space-y-2 pl-6 text-ink-2">
                    {changes.map((change, index) => (
                      <li key={index}>
                        <Inline content={change} />
                      </li>
                    ))}
                  </ul>
                </Fragment>
              ))}
            </section>
          );
        })}
      </div>
    </main>
  );
}
