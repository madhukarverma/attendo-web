// The days the Classes screen offers (spec 5.5 and 8.4).
import type { TermRecord } from '../academics/types';
import { addDays, type IsoDate } from './local';

/** A run of days, both ends included. */
export interface DayRange {
  first: IsoDate;
  last: IsoDate;
}

/** The strip always reaches this far to both sides of today. */
const DAYS_AROUND_TODAY = 7;

/**
 * 5.5's range, from the term's own dates until the college calendar exists (Stage 3): from the
 * term's first day or 7 days ago, whichever is earlier, to its last day or 7 days ahead,
 * whichever is later.
 */
export function dayStripRange(
  term: Pick<TermRecord, 'startsOn' | 'endsOn'>,
  today: IsoDate,
): DayRange {
  const before = addDays(today, -DAYS_AROUND_TODAY);
  const after = addDays(today, DAYS_AROUND_TODAY);
  return {
    first: term.startsOn < before ? term.startsOn : before,
    last: term.endsOn > after ? term.endsOn : after,
  };
}

/** Every day of the range, in order. */
export function daysOf({ first, last }: DayRange): IsoDate[] {
  const days: IsoDate[] = [];
  for (let day = first; day <= last; day = addDays(day, 1)) days.push(day);
  return days;
}
