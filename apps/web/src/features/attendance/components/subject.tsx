'use client';
import { phosphateMood, type Mark } from '@attendo/core';
import { EmptyState } from '@attendo/ui/components/empty-state';
import { MovingMascot } from '@attendo/ui/components/moving-mascot';
import { Skeleton } from '@attendo/ui/components/skeleton';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';
import { BackLink } from '../../../lib/back-link';
import { Loading } from '../../../lib/loading';
import { useToast } from '../../../lib/toasts';
import { withDay } from '../day-address';
import { useSubject, type HistoryDay, type SubjectAttendance } from '../hooks/use-subject';
import { ClassNote } from './class-note';
import type { SubjectCopy } from './copy';
import { MarkHistory } from './mark-history';
import { markedText, numbersText } from './mark-text';
import { NumbersCard } from './subject-numbers';

// A subject's page (spec 8.4): how it stands, and every mark, each to be corrected; Phosphate looks
// as it stands (9.7). It opens in one of the 9.12 states. From 1024 px the numbers stay in sight
// beside the history, so they are seen to follow a correction far down.

export function Subject({ copy }: { copy: SubjectCopy }) {
  const view = useSubject();
  const title = useRef<HTMLHeadingElement>(null);
  // The day that Classes showed (day-address.ts).
  const classes = withDay('/app/classes', useSearchParams().get('date'));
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
          <div className="min-w-0">
            <h1
              ref={title}
              tabIndex={-1}
              className={loading ? 'sr-only' : 'font-display text-h1 focus:outline-none'}
            >
              {subject?.numbers.shortName ?? copy.title}
            </h1>
            {subject && <p className="text-ink-2">{subject.numbers.name}</p>}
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
          <Skeleton height="5rem" radius="var(--corner-16)" />
          <Skeleton height="16rem" radius="var(--corner-24)" />
          <Skeleton height="16rem" radius="var(--corner-16)" />
        </Loading>
      )}
      {view.state === 'failed' && (
        <ClassNote
          copy={copy}
          code="SYS-900"
          retry={() => {
            // The note goes, and this button with it.
            title.current?.focus();
            view.retry();
          }}
        />
      )}
      {view.state === 'notFound' && (
        <EmptyState
          headingLevel={2}
          illustration={<MovingMascot kind="phosphate" mood="neutral" />}
          title={copy.notFound.title}
          text={copy.notFound.text}
          action={
            <Link href={classes} className="ui-button ui-button--primary">
              {copy.notFound.action}
            </Link>
          }
        />
      )}
      {subject && <Attendance copy={copy} subject={subject} />}
    </main>
  );
}

/** The numbers and the history, and what a mark in it says. */
function Attendance({ copy, subject }: { copy: SubjectCopy; subject: SubjectAttendance }) {
  const { numbers, days, failure, mark } = subject;
  const archived = subject.subject.archived_at !== null;
  const toast = useToast('marked');
  const [told, setTold] = useState<'marked' | 'undone' | null>(null);

  function press({ date, mark: previous }: HistoryDay, next: Mark | null) {
    setTold('marked');
    void mark(date, next).then((refusal) => {
      if (refusal !== null) return;
      toast(markedText(numbers.shortName, next, copy.marked), {
        label: copy.marked.undo,
        onClick() {
          setTold('undone');
          void mark(date, previous);
        },
      });
    });
  }

  return (
    <div className="flex flex-col gap-8 lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start">
      <div className="flex flex-col gap-4 lg:sticky lg:top-6">
        <NumbersCard copy={copy} numbers={numbers} colorIndex={subject.subject.color_index} />
        {archived && <p>{copy.archived}</p>}
      </div>
      <MarkHistory
        copy={copy}
        name={numbers.shortName}
        days={days}
        readOnly={archived}
        failure={failure}
        onMark={press}
      />
      {/* What a mark or its undo did, for a student who can't see the numbers change. */}
      <p role="status" className="sr-only">
        {told !== null && failure === null && numbersText(numbers, told === 'undone', copy)}
      </p>
    </div>
  );
}
