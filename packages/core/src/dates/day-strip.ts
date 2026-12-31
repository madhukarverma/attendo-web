// The days the Classes screen offers (spec 5.5 and 8.4).
import type { TermRecord } from '../academics/types';
import type { SessionDates } from '../calendar/class-days';
import { addDays, type IsoDate } from './local';

/** A run of days, both ends included. */
export interface DayRange {
  first: IsoDate;
  last: IsoDate;
}

/** The strip always reaches this far to both sides of today. */
const DAYS_AROUND_TODAY = 7;

/**
 * 5.5's range: from the first day of classes or 7 days ago, whichever is earlier, to the
 * semester's last day or 7 days ahead, whichever is later. The term's own dates stand in for what
 * the college's calendar doesn't say, and for all of it while the calendar isn't known.
 */
export function dayStripRange(
  term: Pick<TermRecord, 'startsOn' | 'endsOn'>,
  today: IsoDate,
  calendar?: Pick<SessionDates, 'classesStart' | 'semesterEnd'>,
): DayRange {
  const start = calendar?.classesStart ?? term.startsOn;
  const end = calendar?.semesterEnd ?? term.endsOn;
  const before = addDays(today, -DAYS_AROUND_TODAY);
  const after = addDays(today, DAYS_AROUND_TODAY);
  return {
    first: start < before ? start : before,
    last: end > after ? end : after,
  };
}

/** Every day of the range, in order. */
export function daysOf({ first, last }: DayRange): IsoDate[] {
  const days: IsoDate[] = [];
  for (let day = first; day <= last; day = addDays(day, 1)) days.push(day);
  return days;
}
