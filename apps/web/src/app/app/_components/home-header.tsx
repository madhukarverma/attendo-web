'use client';
import { greeting, isWeekend, nickname, type Greeting } from '@attendo/core';
import { useStudent } from '../../../features/academics';
import { fill } from '../../../lib/copy';
import { formatDay } from '../../../lib/dates';
import { useCollegeTime, useToday } from '../../../lib/use-today';

// Home's header (spec 8.3): the greeting with the student's nickname (HOME-F-001) and the date,
// both by the college's clock (0.6), and the line above the cards (HOME-F-003), which before the
// calendar only knows the weekend (Stage 2 D5). The page the server sends holds none of it: the
// name comes from the shared data on this device, and a kept page may be opened on another day.

export interface HomeCopy {
  /** With {name}; `unknown` is without, until the student is known. */
  greetings: Record<Greeting | 'unknown', string>;
  weekend: string;
}

export function HomeHeader({ copy }: { copy: HomeCopy }) {
  const academic = useStudent();
  const { student = null, college = null } = academic.state === 'ready' ? academic.value : {};
  const timeZone = college?.timezone ?? null;
  const now = useCollegeTime(timeZone, greeting);
  const today = useToday(timeZone);
  return (
    <header className="flex flex-col gap-1">
      {/* Focusable from script only: where the focus goes when the welcome card closes. */}
      <h1 tabIndex={-1} className="font-display text-h1 text-balance focus:outline-none">
        {student === null
          ? copy.greetings.unknown
          : fill(copy.greetings[now ?? 'hi'], { name: nickname(student.displayName) })}
      </h1>
      {/* Its place is kept, so nothing moves when the date arrives. */}
      <p className="min-h-6 text-ink-2">
        {today !== null && <time dateTime={today}>{formatDay(today)}</time>}
      </p>
      {college !== null && today !== null && isWeekend(today, college.weekendDays) && (
        <p className="font-display text-small font-bold">{copy.weekend}</p>
      )}
    </header>
  );
}
