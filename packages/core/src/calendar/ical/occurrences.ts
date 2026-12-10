// The class occurrences the feed lists (CAL-F-010 item 3).
import { type IsoDate, addDays, eachDate } from '../../dates/iso-date';
import type { DayClass } from '../../timetable/types';

export interface ClassOccurrence {
  date: IsoDate;
  entry: DayClass;
}

/** The feed covers the term start to the term end plus 30 days (CAL-F-010 item 3). */
export const FEED_DAYS_AFTER_TERM = 30;

export function feedRange(term: { startsOn: IsoDate; endsOn: IsoDate }): {
  from: IsoDate;
  to: IsoDate;
} {
  return { from: term.startsOn, to: addDays(term.endsOn, FEED_DAYS_AFTER_TERM) };
}

/**
 * Every class in [from, to]: the effective timetable (group changes applied) on class days, with
 * cancelled classes removed. A class group's extra class is kept even on a day that isn't a class
 * day, because the class rep scheduled it for that date on purpose.
 */
export function classOccurrences(input: {
  from: IsoDate;
  to: IsoDate;
  isClassDay: (date: IsoDate) => boolean;
  dayClasses: (date: IsoDate) => readonly DayClass[];
}): ClassOccurrence[] {
  const out: ClassOccurrence[] = [];
  for (const date of eachDate(input.from, input.to)) {
    const classDay = input.isClassDay(date);
    for (const entry of input.dayClasses(date)) {
      if (entry.cancelled) continue;
      if (classDay || entry.source === 'extra') out.push({ date, entry });
    }
  }
  return out;
}
