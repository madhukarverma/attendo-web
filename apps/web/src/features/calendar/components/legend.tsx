import { DayChip, type DayTint } from '@attendo/ui/components/day-kind';
import { useId } from 'react';
import type { CalendarCopy } from './copy';

/** By what says most of a day (5.5), the weekend last. */
const TINTS: readonly DayTint[] = [
  'holiday',
  'exam',
  'classes_start',
  'classes_end',
  'event',
  'deadline',
  'weekend',
];

/** What the month's colours and marks mean (CAL-F-001). */
export function Legend({ copy }: { copy: Pick<CalendarCopy, 'month' | 'kinds'> }) {
  const title = useId();
  return (
    <section aria-labelledby={title} className="flex flex-col gap-2">
      <h2 id={title} className="text-small font-semibold text-ink-2">
        {copy.month.legend}
      </h2>
      <ul className="flex flex-wrap gap-2">
        {TINTS.map((tint) => (
          <li key={tint}>
            <DayChip tint={tint}>{copy.kinds[tint]}</DayChip>
          </li>
        ))}
      </ul>
    </section>
  );
}
