'use client';
import { greeting, nickname, type Greeting } from '@attendo/core';
import type { ReactNode } from 'react';
import { useStudent } from '../../../features/academics';
import { fill } from '../../../lib/copy';
import { formatDay } from '../../../lib/dates';
import { useSlideBelow } from '../../../lib/slide-below';
import { useCollegeTime, useToday } from '../../../lib/use-today';

// Home's header (spec 8.3): the greeting with the student's nickname (HOME-F-001) and the date,
// both by the college's clock (0.6), and the calendar's line above the cards (HOME-F-003). The page
// the server sends holds none of it: the name comes from the shared data on this device, and a kept
// page may be opened on another day.

export interface HomeCopy {
  /** With {name}; `unknown` is without, until the student is known. */
  greetings: Record<Greeting | 'unknown', string>;
}

export function HomeHeader({ copy, todaysLine }: { copy: HomeCopy; todaysLine: ReactNode }) {
  const academic = useStudent();
  const { student = null, college = null } = academic.state === 'ready' ? academic.value : {};
  const timeZone = college?.timezone ?? null;
  const now = useCollegeTime(timeZone, greeting);
  const today = useToday(timeZone);
  const named = useSlideBelow(student !== null);
  return (
    <header data-blocks className="flex flex-col gap-1">
      {/* Focusable from script only: where the focus goes when the welcome card closes. */}
      <h1
        tabIndex={-1}
        className="min-h-[1lh] font-display text-h1 text-balance focus:outline-none"
      >
        {student === null ? (
          copy.greetings.unknown
        ) : (
          // A long one takes a second line on a phone.
          <span ref={named}>
            {fill(copy.greetings[now ?? 'hi'], { name: nickname(student.displayName) })}
          </span>
        )}
      </h1>
      {/* Its place is kept, so nothing moves when the date arrives. */}
      <p className="min-h-6 text-ink-2">
        {today !== null && <time dateTime={today}>{formatDay(today)}</time>}
      </p>
      {todaysLine}
    </header>
  );
}
