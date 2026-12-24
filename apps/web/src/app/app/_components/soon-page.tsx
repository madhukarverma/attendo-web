import 'server-only';
import { EmptyState } from '@attendo/ui/components/empty-state';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import type { Destination } from './shell-copy';

// The tabs before their features arrive (Stage 1 TG10): the page's h1 and a 9.12 empty state that
// says plainly what will show here. Each feature's stage replaces its page.

type SoonDestination = Exclude<Destination, 'classes' | 'settings'>;

const TITLES = {
  home: 'home.title',
  tasks: 'tasks.title',
  focus: 'focus.title',
  stats: 'insights.title',
  groups: 'groups.title',
  calendar: 'calendar.title',
  timetable: 'timetable.title',
  friends: 'friends.title',
  notifications: 'notifications.title',
} as const satisfies Record<SoonDestination, string>;

export async function SoonMain({
  page,
  children,
}: {
  page: SoonDestination;
  children?: ReactNode;
}) {
  const t = await getTranslations();
  return (
    <main id="main" className="mx-auto max-w-[1200px] px-4 pt-6 pb-16">
      {/* Focusable from script only: where focus goes when the welcome card closes. */}
      <h1 tabIndex={-1} className="font-display text-h1 focus:outline-none">
        {t(TITLES[page])}
      </h1>
      {children}
      <EmptyState
        className="mt-12"
        headingLevel={2}
        title={t(`shell.soon.${page}.title`)}
        text={t(`shell.soon.${page}.text`)}
      />
    </main>
  );
}

/** `export const generateMetadata = soonMetadata('tasks');` */
export function soonMetadata(page: SoonDestination) {
  return async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations();
    return { title: t(TITLES[page]) };
  };
}

/** `export default soonPage('tasks');` */
export function soonPage(page: SoonDestination) {
  return function SoonPage() {
    return <SoonMain page={page} />;
  };
}
