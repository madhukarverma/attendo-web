'use client';
import { phosphateMood } from '@attendo/core';
import { Chip } from '@attendo/ui/components/chip';
import { MovingMascot } from '@attendo/ui/components/moving-mascot';
import { SegmentedControl } from '@attendo/ui/components/segmented-control';
import { Skeleton } from '@attendo/ui/components/skeleton';
import { useRef, type ReactNode, type RefObject } from 'react';
import { fill } from '../../../lib/copy';
import { formatDay } from '../../../lib/dates';
import { Loading } from '../../../lib/loading';
import { useAddressParam } from '../../../lib/use-address-param';
import { usePart } from '../../../lib/use-part';
import { AddSubject, type SubjectsCopy } from '../../academics';
import { useClasses, type ClassesDay } from '../hooks/use-classes';
import { ClassList } from './class-list';
import { ClassNote } from './class-note';
import type { ClassesCopy } from './copy';
import { DatePicker } from './date-picker';
import { DayStrip } from './day-strip';
import { LIST, STACK, SWIPE } from './layout';
import { NoSubjects } from './no-subjects';

// The Classes screen (spec 8.4): the header with the day and Phosphate, whose mood follows the
// day's marks (9.7), then one of the 9.12 states; for the student's subjects, the strip of days and
// one of two views, which share the visit's undo history (use-classes.ts). A press shows at once
// (use-marking.ts). Swipe comes with Motion, so it loads when it is first opened (PERF-N-007).

function Header({
  copy,
  titleRef,
  day,
  todaysLine,
  mascot,
}: {
  copy: ClassesCopy;
  titleRef: RefObject<HTMLHeadingElement | null>;
  day: ClassesDay | null;
  todaysLine: ReactNode;
  mascot: ReactNode;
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
        {/* The line is about today. It comes after the classes, whose numbers its reading would hold up
            (PERF-N-005), and is kept while another day is shown: it follows the device's data. Without
            a line there is no space for one either. */}
        {day && (
          <div className="contents" hidden={day.date !== day.today}>
            {todaysLine}
          </div>
        )}
      </div>
      {mascot}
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

function loadSwipe() {
  return import('./swipe');
}

/** The strip of days and the switch between the views. */
function ControlsSkeleton() {
  return (
    <>
      <Skeleton className="reveal-after-150ms" height="64px" radius="var(--corner-24)" />
      <Skeleton
        className="reveal-after-150ms max-w-[26rem] self-center"
        height="44px"
        radius="var(--corner-full)"
      />
    </>
  );
}

/** The height of a subject's card at each of its layouts; a phone's is the middle one, since some
 * names take two lines there. */
function CardSkeleton() {
  return (
    <Skeleton
      className="[--card:13.5rem] @2xl:[--card:9.375rem] @4xl:[--card:7rem] @5xl:[--card:5.875rem]"
      height="var(--card)"
      radius="var(--corner-24)"
    />
  );
}

/** Swipe's stack and its row of buttons. */
function SwipeSkeleton() {
  return (
    <>
      <Skeleton className={STACK} height="auto" radius="var(--corner-24)" />
      <div className="flex justify-around pt-8 [@media(height<41rem)]:pt-1">
        {['undo', 'left', 'down', 'right', 'up'].map((button) => (
          <Skeleton key={button} width="44px" height="44px" radius="var(--corner-full)" />
        ))}
      </div>
    </>
  );
}

export interface ClassesProps {
  copy: ClassesCopy;
  /** Academics' words, for adding a subject. */
  subjects: SubjectsCopy;
  /** The calendar's line for today (HOME-F-003). */
  todaysLine: ReactNode;
}

export function Classes({ copy, subjects, todaysLine }: ClassesProps) {
  const view = useClasses();
  const title = useRef<HTMLHeadingElement>(null);
  const [mode, setMode] = useAddressParam('mode');
  const swiping = mode === 'swipe';
  const swipe = usePart(loadSwipe, swiping);
  const loading = view.state === 'loading';
  const day = view.state === 'ready' ? view.day : null;
  const marked = day?.rows.filter((row) => row.mark !== null) ?? [];
  // Swipe has no card left then (9.12).
  const caughtUp = swiping && day?.rows.every((row) => row.mark !== null || row.archived) === true;

  return (
    <main
      id="main"
      // Clipped: a card that has been swiped away is beside the page.
      className={`mx-auto flex max-w-[1200px] grow flex-col gap-4 overflow-clip px-4 pt-4 sm:gap-6 sm:pt-6 ${swiping ? 'lg:pb-2' : 'pb-16'}`}
    >
      <Header
        copy={copy}
        titleRef={title}
        day={day}
        todaysLine={todaysLine}
        mascot={
          // Without subjects Phosphate stands in the empty state instead.
          view.state !== 'noSubjects' && (
            <MovingMascot
              kind="phosphate"
              mood={caughtUp ? 'happy' : phosphateMood(marked.map((row) => row.tone))}
              size={80}
              // And where Swipe has room for one, when every subject is marked.
              className={caughtUp ? 'tall:hidden' : undefined}
            />
          )
        }
      />
      {loading && <ControlsSkeleton />}
      {loading && !swiping && (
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
      {view.state === 'failed' && (
        <ClassNote copy={copy} code="SYS-900" retry={view.retry} next={title} />
      )}
      {view.state === 'noSubjects' && (
        <NoSubjects copy={copy.noSubjects} mascot="phosphate" headingLevel={2} />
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
          <SegmentedControl
            className="w-full max-w-[26rem] self-center"
            label={copy.views.label}
            segments={[
              { value: 'list', label: copy.views.list },
              { value: 'swipe', label: copy.views.swipe },
            ]}
            value={swiping ? 'swipe' : 'list'}
            onChange={(next) => {
              setMode(next === 'swipe' ? next : null);
            }}
          />
          {day.block !== null && (
            <p className={`text-ink-2 ${swiping ? 'text-center' : ''}`}>
              {copy.blocked[day.block]}
            </p>
          )}
          {!swiping && <ClassList copy={copy} day={day} />}
          {!swiping && view.state === 'ready' && <AddSubject copy={subjects} {...view.adding} />}
          {swiping && swipe.state === 'ready' && <swipe.value.Swipe copy={copy} day={day} />}
          {swiping && swipe.state === 'failed' && (
            <ClassNote copy={copy} code="SYS-900" retry={swipe.retry} next={title} />
          )}
        </>
      )}
      {/* One for its data and its chunk, whichever comes last. */}
      {swiping && (loading || (day !== null && swipe.state === 'loading')) && (
        <Loading
          label={copy.loading}
          slowNote={copy.stillLoading}
          className={SWIPE}
          testId="swipe-skeleton"
        >
          <SwipeSkeleton />
        </Loading>
      )}
    </main>
  );
}
