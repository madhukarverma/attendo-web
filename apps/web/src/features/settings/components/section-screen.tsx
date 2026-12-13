import 'server-only';
import { CaretLeftIcon } from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { EmptyState } from '@attendo/ui/components/empty-state';
import type { Section } from '../sections';

// A settings section's page: a way back to all settings, the section's h1, then its content.

export async function SectionScreen({
  section,
  children,
}: {
  section: Section;
  children: ReactNode;
}) {
  const t = await getTranslations('settings');
  return (
    <main id="main" className="mx-auto max-w-[45rem] px-4 pt-6 pb-16">
      <Link href="/app/settings" className="ui-button ui-button--ghost ui-button--sm">
        <span className="ui-button__icon" aria-hidden="true">
          <CaretLeftIcon size={20} weight="bold" />
        </span>
        <span className="ui-button__label">{t('back')}</span>
      </Link>
      <h1 className="mt-2 font-display text-h1">{t(`sections.${section}`)}</h1>
      <div className="mt-6 flex flex-col gap-4">{children}</div>
    </main>
  );
}

/** A section that arrives with a later stage (9.12: say plainly what will show here). */
export async function SectionSoon({ section }: { section: Section }) {
  const t = await getTranslations('settings.soon');
  return (
    <SectionScreen section={section}>
      <EmptyState className="mt-6" headingLevel={2} title={t('title')} text={t('text')} />
    </SectionScreen>
  );
}
