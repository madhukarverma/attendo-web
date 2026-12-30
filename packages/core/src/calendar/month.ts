// The month calendar (CAL-F-001): its days, their tints and their dots (spec 5.5, 8.4).
import { addDays, isoWeekday, isWeekend, type IsoDate } from '../dates/local';
import type { CollegeDays } from './class-days';
import { eventsOn, type CalendarEvent, type CalendarKind } from './events';

export interface MonthDay {
  date: IsoDate;
  /** False for the days of the months beside it, which fill the first and the last week. */
  inMonth: boolean;
}

/** The 4 to 6 weeks of the month that `date` is in, each from Monday to Sunday (0.6). */
export function monthWeeks(date: IsoDate): MonthDay[][] {
  const month = date.slice(0, 7);
  const first = `${month}-01`;
  let day = addDays(first, 1 - isoWeekday(first));
  const weeks: MonthDay[][] = [];
  do {
    const week = Array.from({ length: 7 }, (_, at) => addDays(day, at));
    weeks.push(week.map((one) => ({ date: one, inMonth: one.startsWith(month) })));
    day = addDays(day, 7);
  } while (day.startsWith(month));
  return weeks;
}

/** The kinds of a date's events, each once, the most important first: its dots. */
export function kindsOn(events: readonly CalendarEvent[], date: IsoDate): CalendarKind[] {
  return [...new Set(eventsOn(events, date).map(({ kind }) => kind))];
}

/**
 * The month tints a day by its most important event, or else as a weekend; null for neither. The
 * strip in Classes tints only the days off: see `dayOff`.
 */
export function dayTint(
  date: IsoDate,
  { weekendDays, events }: CollegeDays,
): CalendarKind | 'weekend' | null {
  return kindsOn(events, date)[0] ?? (isWeekend(date, weekendDays) ? 'weekend' : null);
}
