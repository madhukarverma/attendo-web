'use client';
import { EmptyState } from '@attendo/ui/components/empty-state';
import { MovingMascot } from '@attendo/ui/components/moving-mascot';
import { Skeleton } from '@attendo/ui/components/skeleton';
import Link from 'next/link';
import { useRef } from 'react';
import { DeviceError } from '../../../lib/device-error';
import { LinkLabel } from '../../../lib/link-status';
import { Loading } from '../../../lib/loading';
import { useStudentDays } from '../hooks/use-student-days';
import { CalendarDays } from './calendar-days';
import type { CalendarCopy } from './copy';

/** The calendar's page (CAL-F-001), in one of the 9.12 states. */
export function Calendar({ copy }: { copy: CalendarCopy }) {
  const calendar = useStudentDays();
  const title = useRef<HTMLHeadingElement>(null);
  return (
    <main
      id="main"
      className="mx-auto flex max-w-[1200px] grow flex-col gap-4 px-4 pt-4 pb-16 sm:gap-6 sm:pt-6"
    >
      <h1 ref={title} tabIndex={-1} className="font-display text-h1 focus:outline-none">
        {copy.title}
      </h1>
      {calendar.state === 'loading' && (
        <Loading
          label={copy.loading}
          slowNote={copy.stillLoading}
          className="flex flex-col gap-6"
          testId="calendar-skeleton"
        >
          {/* The month, and the day's agenda below it or beside it. */}
          <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <Skeleton height="20rem" radius="var(--corner-24)" />
            <Skeleton height="16rem" radius="var(--corner-24)" />
          </div>
        </Loading>
      )}
      {calendar.state === 'failed' && (
        <DeviceError
          copy={copy}
          retry={() => {
            // The note goes, and its button with it.
            title.current?.focus();
            calendar.retry();
          }}
        />
      )}
      {calendar.state === 'ready' && calendar.value === null && (
        <EmptyState
          headingLevel={2}
          illustration={<MovingMascot kind="phosphate" mood="neutral" />}
          title={copy.noCollege.title}
          text={copy.noCollege.text}
          action={
            <Link href="/app/settings/academics" className="ui-button ui-button--primary">
              <LinkLabel>{copy.noCollege.action}</LinkLabel>
            </Link>
          }
        />
      )}
      {calendar.state === 'ready' && calendar.value !== null && (
        <CalendarDays copy={copy} calendar={calendar.value} />
      )}
    </main>
  );
}
