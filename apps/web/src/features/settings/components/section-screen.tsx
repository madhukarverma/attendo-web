import 'server-only';
import { EmptyState } from '@attendo/ui/components/empty-state';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { BackLink } from '../../../lib/back-link';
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
      <BackLink href="/app/settings" label={t('back')} />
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
