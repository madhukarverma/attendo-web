'use client';
import { mascotLine, type MascotLine } from '@attendo/core';
import { useState } from 'react';
import { fill } from '../../../lib/copy';
import { slideBelow } from '../../../lib/slide-below';
import { useDaysSoFar } from '../hooks/use-student-days';
import type { MascotLineCopy } from './copy';

/** What the college's calendar and the student's own say about today (spec 5.5), in words. */
function lineText(line: MascotLine, copy: MascotLineCopy): string {
  switch (line.line) {
    case 'classes_start':
    case 'classes_end':
    case 'weekend':
      return copy[line.line];
    case 'holiday':
    case 'deadline':
      return fill(copy[line.line], { title: line.title });
    case 'exam':
    case 'event': {
      const { title, dayOf } = line;
      if (dayOf === null) return fill(copy[line.line], { title });
      const { day, of } = dayOf;
      return fill(copy[`${line.line}Day`], { title, day: String(day), of: String(of) });
    }
    case 'upcoming': {
      const { title, inDays } = line;
      if (inDays === 1) return fill(copy.tomorrow, { title });
      return fill(copy.upcoming, { title, count: String(inDays) });
    }
  }
}

/** Today's line, or nothing. It never waits for the timetable: see `useDaysSoFar`. */
export function TodaysLine({ copy }: { copy: MascotLineCopy }) {
  const calendar = useDaysSoFar();
  const line = calendar && mascotLine(calendar.today, calendar.days);
  // One that is there from the start, with what is below it, moves nothing.
  const [late] = useState(line === null);
  if (line === null) return null;
  return (
    <p ref={late ? slideBelow : undefined} className="font-display text-small font-bold">
      {lineText(line, copy)}
    </p>
  );
}
