'use client';
import { phosphateMood, type Mark, type Mood } from '@attendo/core';
import { Button } from '@attendo/ui/components/button';
import { Chip } from '@attendo/ui/components/chip';
import { EmptyState } from '@attendo/ui/components/empty-state';
import { ErrorNote } from '@attendo/ui/components/error-note';
import { MovingMascot } from '@attendo/ui/components/moving-mascot';
import { Skeleton } from '@attendo/ui/components/skeleton';
import Link from 'next/link';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { fill, helpHref } from '../../../lib/copy';
import { formatDay } from '../../../lib/dates';
import { Loading } from '../../../lib/loading';
import { useToast } from '../../../lib/toasts';
import type { ClassRow } from '../class-rows';
import { useClasses, type ClassesDay } from '../hooks/use-classes';
import type { MarkError } from '../hooks/use-marking';
import type { ClassesCopy } from './copy';
import { DatePicker } from './date-picker';
import { DayStrip } from './day-strip';
import { lineText, markedText, percentText } from './mark-text';
import { SubjectCard } from './subject-card';

// The Classes screen (spec 8.4): the header with the day and Phosphate, whose mood follows the
// day's marks (9.7), then one of the 9.12 states; for the student's subjects, the strip of days
// and a card each. A press shows at once (use-marking.ts), and once it is saved a toast offers to
// undo it (ATT-F-030); one that couldn't be saved is taken back, and says why on its own card.

function Header({
  copy,
  titleRef,
  day,
  mood,
}: {
  copy: ClassesCopy;
  titleRef: RefObject<HTMLHeadingElement | null>;
  day: ClassesDay | null;
  mood: Mood | null;
}) {
  return (
    <header className="flex items-center justify-between gap-4">
      <div className="flex min-w-0 flex-col items-start gap-2">
        <h1 ref={titleRef} tabIndex={-1} className="font-display text-h1 focus:outline-none">
          {copy.title}
        </h1>
        {/* Its place is kept, so nothing moves when the day arrives. */}
        <div className="flex min-h-[44px] items-center gap-2">
          {day && <ChosenDay copy={copy} day={day} />}
        </div>
        {day?.weekend && <p className="font-display text-small font-bold">{copy.weekend}</p>}
      </div>
      {mood !== null && <MovingMascot kind="phosphate" mood={mood} size={80} />}
    </header>
  );
}

/** The calendar button and the shown day's pill, which goes back to today (8.4). */
function ChosenDay({ copy, day }: { copy: ClassesCopy; day: ClassesDay }) {
  const isToday = day.date === day.today;
  const text = formatDay(day.date);
  return (
    <>
      <DatePicker
        label={copy.chooseDate}
        first={day.days.at(0)}
        last={day.days.at(-1)}
        chosen={day.date}
        onChoose={day.choose}
      />
      <Chip
        selected={isToday}
        aria-label={isToday ? undefined : fill(copy.backToToday, { day: text })}
        onClick={() => {
          day.choose(null);
        }}
      >
        <time dateTime={day.date}>{text}</time>
      </Chip>
    </>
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
  const toast = useToast('marked');
  const [told, setTold] = useState<{ id: string; undone: boolean } | null>(null);
  const day = view.state === 'ready' ? view.day : null;
  const changed = day?.rows.find((row) => row.id === told?.id);
  // For what comes after the press: the end of its save, and "Undo", by then perhaps tomorrow.
  const latest = useRef(day);
  useEffect(() => {
    latest.current = day;
  });

  function press({ date, mark }: ClassesDay, row: ClassRow, next: Mark | null) {
    setTold({ id: row.id, undone: false });
    void mark(row, next).then((saved) => {
      if (!saved) return;
      // The card with this mark: it is what stays if "Undo" finds its subject archived (ATT-302).
      const marked = latest.current?.rows.find(({ id }) => id === row.id) ?? row;
      toast(markedText(row.shortName, next, copy.marked), {
        label: copy.marked.undo,
        onClick() {
          latest.current?.choose(date);
          setTold({ id: row.id, undone: true });
          void mark(marked, row.mark);
        },
      });
    });
  }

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
        day={day}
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
          <Skeleton className="mb-2" height="64px" radius="var(--corner-24)" />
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
      {day !== null && (
        <>
          <DayStrip
            copy={copy}
            days={day.days}
            chosen={day.date}
            today={day.today}
            marked={day.marked}
            onChoose={day.choose}
          />
          {day.block !== null && <p className="text-ink-2">{copy.blocked[day.block]}</p>}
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
                  onMark={(pressed, next) => {
                    press(day, pressed, next);
                  }}
                  note={failure && note(failure)}
                />
              );
            })}
          </ul>
          {/* What the mark or its undo did, for a student who can't see the card change. */}
          <p role="status" className="sr-only">
            {changed &&
              fill(told?.undone ? copy.undone : copy.numbersOf, {
                name: changed.shortName,
                percent: percentText(changed),
                line: lineText(changed, copy.lines),
              })}
          </p>
        </>
      )}
    </main>
  );
}
