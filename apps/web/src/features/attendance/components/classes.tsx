'use client';
import { phosphateMood, type IsoDate, type Mood } from '@attendo/core';
import { Button } from '@attendo/ui/components/button';
import { StaticChip } from '@attendo/ui/components/chip';
import { EmptyState } from '@attendo/ui/components/empty-state';
import { ErrorNote } from '@attendo/ui/components/error-note';
import { MovingMascot } from '@attendo/ui/components/moving-mascot';
import { Skeleton } from '@attendo/ui/components/skeleton';
import Link from 'next/link';
import { useRef, type RefObject } from 'react';
import { helpHref } from '../../../lib/copy';
import { formatDay } from '../../../lib/dates';
import { Loading } from '../../../lib/loading';
import { useClasses } from '../hooks/use-classes';
import type { MarkError } from '../hooks/use-marking';
import type { ClassesCopy } from './copy';
import { SubjectCard } from './subject-card';

// The Classes screen (spec 8.4): the header with the day and Phosphate, whose mood follows the
// day's marks (9.7), then one of the 9.12 states; for the student's subjects, a card each. A press
// shows at once (use-marking.ts); one that couldn't be saved is taken back, and says why on its
// own card.

function Header({
  copy,
  titleRef,
  date,
  mood,
  weekend,
}: {
  copy: ClassesCopy;
  titleRef: RefObject<HTMLHeadingElement | null>;
  date: IsoDate | null;
  mood: Mood | null;
  weekend: boolean;
}) {
  return (
    <header className="flex items-center justify-between gap-4">
      <div className="flex min-w-0 flex-col items-start gap-2">
        <h1 ref={titleRef} tabIndex={-1} className="font-display text-h1 focus:outline-none">
          {copy.title}
        </h1>
        {/* Its place is kept, so nothing moves when the day arrives. */}
        <div className="min-h-8">
          {date !== null && (
            <StaticChip>
              <time dateTime={date}>{formatDay(date)}</time>
            </StaticChip>
          )}
        </div>
        {weekend && <p className="font-display text-small font-bold">{copy.weekend}</p>}
      </div>
      {mood !== null && <MovingMascot kind="phosphate" mood={mood} size={80} />}
    </header>
  );
}

const LIST = '@container flex flex-col gap-4';

/** The height of a subject's card whose name takes one line, at each of its layouts. */
function CardSkeleton() {
  return (
    <Skeleton
      className="[--card:13.5rem] @2xl:[--card:9.375rem] @4xl:[--card:7rem] @5xl:[--card:5.875rem]"
      height="var(--card)"
      radius="var(--corner-24)"
    />
  );
}

export function Classes({ copy }: { copy: ClassesCopy }) {
  const view = useClasses();
  const title = useRef<HTMLHeadingElement>(null);
  const day = view.state === 'ready' ? view.day : null;

  function note(code: MarkError, retry?: () => void) {
    return (
      <ErrorNote
        announce
        message={copy.errors[code]}
        code={code}
        report={{ href: helpHref(code), label: copy.reportProblem }}
        action={
          retry && (
            <Button
              variant="secondary"
              onClick={() => {
                // The note goes, and this button with it.
                title.current?.focus();
                retry();
              }}
            >
              {copy.retry}
            </Button>
          )
        }
      />
    );
  }

  return (
    <main id="main" className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 pt-6 pb-16">
      <Header
        copy={copy}
        titleRef={title}
        date={day?.date ?? null}
        weekend={day?.weekend ?? false}
        // Without subjects Phosphate stands in the empty state instead.
        mood={
          view.state === 'noSubjects'
            ? null
            : phosphateMood(
                (day?.rows ?? []).filter((row) => row.mark !== null).map((row) => row.tone),
              )
        }
      />
      {view.state === 'loading' && (
        <Loading
          label={copy.loading}
          slowNote={copy.stillLoading}
          className={LIST}
          testId="classes-skeleton"
        >
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </Loading>
      )}
      {view.state === 'failed' && note('SYS-900', view.retry)}
      {view.state === 'noSubjects' && (
        <EmptyState
          headingLevel={2}
          illustration={<MovingMascot kind="phosphate" mood="neutral" />}
          title={copy.noSubjects.title}
          text={copy.noSubjects.text}
          action={
            <Link href="/app/settings/academics" className="ui-button ui-button--primary">
              {copy.noSubjects.action}
            </Link>
          }
        />
      )}
      {day !== null && day.block !== null && (
        <p className="text-ink-2">{copy.blocked[day.block]}</p>
      )}
      {day !== null && (
        <ul className={LIST}>
          {day.rows.map((row) => {
            const failure = day.failures.get(row.id);
            return (
              <SubjectCard
                key={row.id}
                copy={copy}
                row={row}
                date={day.date}
                dayReadOnly={day.block !== null}
                onMark={day.mark}
                note={failure && note(failure)}
              />
            );
          })}
        </ul>
      )}
    </main>
  );
}
