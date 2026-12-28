import 'server-only';
import { CaretRightIcon } from '@phosphor-icons/react/ssr';
import type { Route } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { LinkIcon } from '../../../lib/link-status';
import { READY_SECTIONS } from '../sections';

// /app/settings (spec 8.12): the sections built so far, each opening its own page, and one line
// for those still to come.

export async function SettingsScreen() {
  const t = await getTranslations('settings');
  return (
    <main id="main" className="mx-auto max-w-[45rem] px-4 pt-6 pb-16">
      <h1 className="font-display text-h1">{t('title')}</h1>
      <ul className="mt-6 flex flex-col gap-3">
        {READY_SECTIONS.map((section) => (
          <li key={section}>
            <Link
              href={`/app/settings/${section}` as Route}
              className="ui-card ui-card--interactive flex items-center gap-4"
            >
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-h3">{t(`sections.${section}`)}</span>
                <span className="text-ink-2">{t(`descriptions.${section}`)}</span>
              </span>
              <LinkIcon>
                <CaretRightIcon size={20} weight="bold" aria-hidden />
              </LinkIcon>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-ink-2">{t('later')}</p>
    </main>
  );
}
