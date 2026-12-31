'use client';
import { phosphateMood, type IsoDate, type Mark } from '@attendo/core';
import { EmptyState } from '@attendo/ui/components/empty-state';
import { MovingMascot } from '@attendo/ui/components/moving-mascot';
import { Skeleton } from '@attendo/ui/components/skeleton';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { BackLink } from '../../../lib/back-link';
import { LinkLabel } from '../../../lib/link-status';
import { Loading } from '../../../lib/loading';
import { useInAddress } from '../../../lib/use-address-param';
import { SubjectActions, type SubjectsCopy } from '../../academics';
import { withDay } from '../../../lib/day-address';
import { useMarkedToast } from '../hooks/use-marked-toast';
import { useSubject, type HistoryDay, type SubjectAttendance } from '../hooks/use-subject';
import { ClassNote } from './class-note';
import type { SubjectCopy } from './copy';
import { GrowingName } from './growing-name';
import { MarkHistory } from './mark-history';
import { numbersText } from './mark-text';
import { NumbersCard } from './subject-numbers';

// A subject's page (spec 8.4): how it stands, what changes the subject itself, and every mark, each
// to be corrected; Phosphate looks as it stands (9.7). It opens in one of the 9.12 states. From
// 1024 px the numbers stay in sight beside the history, so they are seen to follow a correction far
// down.

/** The numbers and the history, and what stands for them while they load. */
const COLUMNS = 'flex flex-col gap-8 lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start';

export interface SubjectProps {
  copy: SubjectCopy;
  /** The words of what changes the subject itself. */
  actions: SubjectsCopy;
}

export function Subject({ copy, actions }: SubjectProps) {
  const view = useSubject();
  const title = useRef<HTMLHeadingElement>(null);
  // The day that Classes showed (day-address.ts).
  const classes = withDay('/app/classes', useInAddress('date'));
  const loading = view.state === 'loading';
  const subject = view.state === 'ready' ? view.value : null;
  return (
    <main
      id="main"
      className="mx-auto flex max-w-[1200px] grow flex-col gap-4 px-4 pt-4 pb-16 sm:gap-6 sm:pt-6"
    >
      <div>
        <BackLink href={classes} label={copy.classes} />
        <header className="mt-2 flex items-center justify-between gap-4">
          <div className="min-w-0 grow">
            <h1
              ref={title}
              tabIndex={-1}
              className={loading ? 'sr-only' : 'font-display text-h1 focus:outline-none'}
            >
              {subject ? (
                <GrowingName id={subject.numbers.id} name={subject.numbers.shortName} />
              ) : (
                copy.title
              )}
            </h1>
            {subject && <p className="text-ink-2">{subject.numbers.name}</p>}
            {loading && (
              <Skeleton
                className="reveal-after-150ms"
                width="16rem"
                height="5rem"
                radius="var(--corner-16)"
              />
            )}
          </div>
          {subject && (
            <MovingMascot
              kind="phosphate"
              mood={phosphateMood(subject.days.length === 0 ? [] : [subject.numbers.tone])}
              size={80}
            />
          )}
        </header>
      </div>
      {loading && (
        <Loading
          label={copy.loading}
          slowNote={copy.stillLoading}
          className="flex flex-col gap-4"
          testId="subject-skeleton"
        >
          <div className={COLUMNS}>
            <div className="flex flex-col gap-4">
              <Skeleton height="16.5rem" radius="var(--corner-24)" />
              <Skeleton width="15rem" height="3rem" radius="var(--corner-16)" />
            </div>
            <Skeleton height="16.5rem" radius="var(--corner-16)" />
          </div>
        </Loading>
      )}
      {view.state === 'failed' && (
        <ClassNote copy={copy} code="SYS-900" retry={view.retry} next={title} />
      )}
      {view.state === 'notFound' && (
        <EmptyState
          headingLevel={2}
          illustration={<MovingMascot kind="phosphate" mood="neutral" />}
          title={copy.notFound.title}
          text={copy.notFound.text}
          action={
            <Link href={classes} className="ui-button ui-button--primary">
              <LinkLabel>{copy.notFound.action}</LinkLabel>
            </Link>
          }
        />
      )}
      {subject && <Attendance copy={copy} actions={actions} subject={subject} />}
    </main>
  );
}

/** The numbers and the history, and what a mark in it says. */
function Attendance({ copy, actions, subject }: SubjectProps & { subject: SubjectAttendance }) {
  const { numbers, days, failures, mark } = subject;
  const { color_index: colorIndex, archived_at: archivedAt } = subject.subject;
  const archived = archivedAt !== null;
  const toast = useMarkedToast(copy.marked);
  const [told, tell] = useState<{ date: IsoDate; undone: boolean } | null>(null);

  function press({ date, mark: previous }: HistoryDay, next: Mark | null) {
    tell({ date, undone: false });
    void mark(date, next).then((refusal) => {
      if (refusal !== null) return;
      toast(numbers.shortName, next, () => {
        tell({ date, undone: true });
        void mark(date, previous);
      });
    });
  }

  return (
    <div className={COLUMNS}>
      <div className="flex flex-col gap-4 lg:sticky lg:top-6">
        <NumbersCard copy={copy} numbers={numbers} colorIndex={colorIndex} />
        {archived && <p>{copy.archived}</p>}
        <SubjectActions
          copy={actions}
          subject={subject.subject}
          minAttendancePercent={subject.minAttendancePercent}
        />
      </div>
      <MarkHistory
        copy={copy}
        name={numbers.shortName}
        days={days}
        readOnly={archived}
        failures={failures}
        onMark={press}
      />
      {/* What a mark or its undo did, for a student who can't see the numbers change. */}
      <p role="status" className="sr-only">
        {told && !failures.has(told.date) && numbersText(numbers, told.undone, copy, 1)}
      </p>
    </div>
  );
}
