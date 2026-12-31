'use client';
import { countMarked, createSummaryMemo, dayPlan } from '@attendo/core';
import { Card } from '@attendo/ui/components/card';
import { MovingMascot } from '@attendo/ui/components/moving-mascot';
import { Skeleton } from '@attendo/ui/components/skeleton';
import { useId, useRef, useState } from 'react';
import { fill } from '../../../lib/copy';
import { Loading } from '../../../lib/loading';
import { formatPercent } from '../../../lib/numbers';
import { slideBelow } from '../../../lib/slide-below';
import { NoSubjects } from '../../academics';
import { noClassesText, useDaysSoFar, type StudentCalendar } from '../../calendar';
import { useTermMarks } from '../hooks/use-term-marks';
import { overview, type Overview } from '../overview';
import type { TermMarks } from '../term-marks';
import { ClassNote } from './class-note';
import type { OverviewCopy } from './copy';
import { ToneChip } from './tone-chip';

// Home's attendance card (spec 8.3, HOME-F-002): how the whole semester stands in one number, with
// Pentose, who looks as it does (9.7), what it is made of, and how many of today's classes are
// marked, in one of the 9.12 states. What is largest is there from the first paint and only changes
// its words and its face (PERF-N-001): the title, the percent, which says "–%" until the device has
// answered, and Pentose. Its lines take the skeleton's room, and today's, which not everyone has,
// moves what is below.

const LINES = 'col-span-full flex flex-col items-start gap-2';

export function OverviewCard({ copy }: { copy: OverviewCopy }) {
  const student = useTermMarks();
  const calendar = useDaysSoFar();
  const [summaryOf] = useState(createSummaryMemo);
  const title = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const value = student.state === 'ready' ? student.value : null;
  // Today's classes are on the device too: with them at once, nothing below moves for them.
  const loading = student.state === 'loading' || (value !== null && calendar === null);
  const term =
    !loading && value?.marks.subjects.length
      ? overview(value.marks, { courses: value.college.courses, summaryOf })
      : null;
  const lectures = term && lecturesText(term, copy);
  const today = value && calendar && todayText(value.marks, calendar, copy);
  const [late] = useState(today === null);
  return (
    <Card
      as="section"
      className="grid grid-cols-[minmax(0,1fr)_auto] gap-y-3"
      aria-labelledby={titleId}
    >
      <h2 ref={title} id={titleId} tabIndex={-1} className="text-h3 focus:outline-none">
        {copy.title}
      </h2>
      {(loading || term !== null) && (
        <>
          <p
            aria-hidden={loading || undefined}
            className={`font-display text-number-xl whitespace-nowrap tabular-nums ${loading ? 'text-ink-2' : ''}`}
          >
            {term === null ? copy.noPercent : formatPercent(term.percent)}
          </p>
          {/* Beside both, without the room around its drawing. */}
          <MovingMascot
            kind="pentose"
            mood={term?.mood ?? 'neutral'}
            className="col-start-2 row-span-2 row-start-1 -m-4 self-center"
          />
        </>
      )}
      {loading && (
        <Loading
          label={copy.loading}
          slowNote={copy.stillLoading}
          className={LINES}
          testId="overview-skeleton"
        >
          {/* The second line's room is the slow note's. */}
          <Skeleton width="14rem" height="32px" radius="var(--corner-full)" />
        </Loading>
      )}
      {term !== null && (
        // As high as its skeleton, also with one line fewer.
        <div className={`${LINES} min-h-[72px]`}>
          {term.begun ? (
            <ToneChip tone={term.below > 0 ? 'below' : 'onTrack'}>
              {standingText(term, copy)}
            </ToneChip>
          ) : (
            <p>{copy.notBegun}</p>
          )}
          {today !== null && <p ref={late ? slideBelow : undefined}>{today}</p>}
          {lectures !== null && <p className="text-ink-2">{lectures}</p>}
        </div>
      )}
      {student.state === 'failed' && (
        <div className="col-span-full">
          <ClassNote copy={copy} code="SYS-900" retry={student.retry} next={title} />
        </div>
      )}
      {!loading && student.state === 'ready' && term === null && (
        <div className="col-span-full">
          <NoSubjects copy={copy.noSubjects} mascot="pentose" headingLevel={3} />
        </div>
      )}
    </Card>
  );
}

/** "All 7 subjects on track", "2 subjects below 75%", or "2 subjects below target" (D6). */
function standingText({ subjects, below, target }: Overview, copy: OverviewCopy): string {
  if (below === 0) {
    return subjects === 1 ? copy.oneOnTrack : fill(copy.allOnTrack, { count: String(subjects) });
  }
  const count = { count: String(below) };
  if (target === null) return below === 1 ? copy.oneBelowOwn : fill(copy.belowOwn, count);
  return fill(below === 1 ? copy.oneBelow : copy.below, {
    ...count,
    target: formatPercent(target),
  });
}

/**
 * "3 classes today, 1 marked", or why there are none; null without a timetable. A subject's mark is
 * for all of its classes that day (Stage 3 clarification d).
 */
function todayText({ marks }: TermMarks, calendar: StudentCalendar, copy: OverviewCopy) {
  const { classes, noClasses } = dayPlan(calendar.today, calendar.days);
  if (noClasses !== null) return noClassesText(noClasses, copy.noClasses);
  const marked = marks.filter(({ date }) => date === calendar.today);
  return fill(classes.length === 1 ? copy.oneClassToday : copy.classesToday, {
    count: String(classes.length),
    marked: String(countMarked(classes, new Set(marked.map((mark) => mark.subject_id)))),
  });
}

/** "112 lectures left"; null when no subject has lecture hours. */
function lecturesText({ lecturesLeft }: Overview, copy: OverviewCopy): string | null {
  if (lecturesLeft === null) return null;
  if (lecturesLeft === 0) return copy.lecturesOver;
  return lecturesLeft === 1
    ? copy.oneLectureLeft
    : fill(copy.lecturesLeft, { count: String(lecturesLeft) });
}
