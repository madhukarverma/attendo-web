'use client';
import { createSummaryMemo } from '@attendo/core';
import { Card } from '@attendo/ui/components/card';
import { MovingMascot } from '@attendo/ui/components/moving-mascot';
import { Skeleton } from '@attendo/ui/components/skeleton';
import { useId, useRef, useState } from 'react';
import { fill } from '../../../lib/copy';
import { Loading } from '../../../lib/loading';
import { formatPercent } from '../../../lib/numbers';
import { useTermMarks } from '../hooks/use-term-marks';
import { overview, type Overview } from '../overview';
import { ClassNote } from './class-note';
import type { OverviewCopy } from './copy';
import { NoSubjects } from './no-subjects';
import { ToneChip } from './tone-chip';

// Home's attendance card (spec 8.3, HOME-F-002): how the whole semester stands in one number, with
// Pentose, who looks as it does (9.7), and what it is made of, in one of the 9.12 states. What is
// largest is there from the first paint and only changes its words and its face (PERF-N-001): the
// title, the percent, which says "–%" until the device has answered, and Pentose.

const LINES = 'col-span-full flex flex-col items-start gap-2';

export function OverviewCard({ copy }: { copy: OverviewCopy }) {
  const student = useTermMarks();
  const [summaryOf] = useState(createSummaryMemo);
  const title = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const loading = student.state === 'loading';
  const value = student.state === 'ready' ? student.value : null;
  const term = value?.marks.subjects.length
    ? overview(value.marks, { courses: value.college.courses, summaryOf })
    : null;
  const lectures = term && lecturesText(term, copy);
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
        <div className={LINES}>
          {value?.marks.marks.length ? (
            <ToneChip tone={term.below > 0 ? 'below' : 'onTrack'}>
              {standingText(term, copy)}
            </ToneChip>
          ) : (
            <p>{copy.nothingMarked}</p>
          )}
          {lectures !== null && <p className="text-ink-2">{lectures}</p>}
        </div>
      )}
      {student.state === 'failed' && (
        <div className="col-span-full">
          <ClassNote copy={copy} code="SYS-900" retry={student.retry} next={title} />
        </div>
      )}
      {student.state === 'ready' && term === null && (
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

/** "112 lectures left"; null when no subject has lecture hours. */
function lecturesText({ lecturesLeft }: Overview, copy: OverviewCopy): string | null {
  if (lecturesLeft === null) return null;
  if (lecturesLeft === 0) return copy.lecturesOver;
  return lecturesLeft === 1
    ? copy.oneLectureLeft
    : fill(copy.lecturesLeft, { count: String(lecturesLeft) });
}
