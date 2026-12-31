import type { HTMLAttributes } from 'react';
import { StaticChip } from './chip';
import { cx } from './helpers';

// What a day of the college's calendar is (spec 5.5), as the month (CAL-F-001) and the strip of
// days (8.4) show it: a tint behind the day, a mark for each kind on it, and a chip with the mark
// and its word, for the legend and a day's agenda. Never by colour alone (9.2): every kind has a
// shape of its own, and its word beside it wherever there is room.

/** The kinds of the calendar's events (5.5). */
export type DayKind = 'holiday' | 'exam' | 'classes_start' | 'classes_end' | 'event' | 'deadline';

/** What can tint a day: a kind, or the weekend. */
export type DayTint = DayKind | 'weekend';

/** Each kind's shape, 8 by 8. */
const SHAPES: Record<DayKind, string> = {
  holiday: 'M4 0a4 4 0 0 1 0 8a4 4 0 0 1 0-8Z',
  exam: 'M4 0 8 4 4 8 0 4Z',
  classes_start: 'M1 0 8 4 1 8Z',
  classes_end: 'M7 0 0 4 7 8Z',
  event: 'M.5 .5h7v7h-7Z',
  deadline: 'M4 0 8 7.5H0Z',
};

/** The class that tints whatever stands for a day. */
export const dayTint = (tint: DayTint) => `ui-day-tint ui-day-tint--${tint}`;

/** A kind's mark, 8 px, in its colour; on a filled day a caller gives it that day's text colour. */
export function DayMark({ kind, className }: { kind: DayKind; className?: string }) {
  return (
    <svg
      viewBox="0 0 8 8"
      width={8}
      height={8}
      className={cx('ui-day-mark', `ui-day-mark--${kind}`, className)}
      aria-hidden="true"
    >
      <path d={SHAPES[kind]} />
    </svg>
  );
}

export interface DayChipProps extends HTMLAttributes<HTMLSpanElement> {
  tint: DayTint;
}

/** The word for a kind, on its tint and beside its mark. */
export function DayChip({ tint, className, children, ...rest }: DayChipProps) {
  return (
    <StaticChip {...rest} className={cx('ui-day-chip', dayTint(tint), className)}>
      {tint !== 'weekend' && <DayMark kind={tint} />}
      {children}
    </StaticChip>
  );
}
