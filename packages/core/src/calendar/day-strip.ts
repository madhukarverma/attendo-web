// The Classes day strip and the month calendar's tints (spec 5.5, 8.4, CAL-F-001).
import {
  type IsoDate,
  type Weekday,
  addDays,
  isoWeekday,
  maxDate,
  minDate,
} from '../dates/iso-date';
import type { ClassDayCalendar, SessionBounds } from './class-days';
import { eventsOn } from './events';
import type { CalendarEvent, CalendarKind } from './types';

/**
 * Day strip range (spec 5.5): from min(classesStart, today - 7) to max(semesterEnd, today + 7).
 * When the session has no classes_start or no end, the term's own dates stand in.
 */
export function dayStripRange(
  today: IsoDate,
  bounds: SessionBounds,
  term: { startsOn: IsoDate; endsOn: IsoDate },
): { from: IsoDate; to: IsoDate } {
  return {
    from: minDate(bounds.classesStart ?? term.startsOn, addDays(today, -7)),
    to: maxDate(bounds.semesterEnd ?? term.endsOn, addDays(today, 7)),
  };
}

export interface DayInfo {
  date: IsoDate;
  weekday: Weekday;
  isWeekend: boolean;
  isHoliday: boolean;
  isClassDay: boolean;
  /** Kinds of the events covering the day, highest priority first, without repeats (the dots). */
  kinds: CalendarKind[];
  /**
   * The day's tint (legend on the month calendar): the highest-priority event kind, else
   * 'weekend', else null. The day strip tints only 'holiday' and 'weekend' (spec 8.4).
   */
  tint: CalendarKind | 'weekend' | null;
}

export function dayInfo(
  date: IsoDate,
  calendar: ClassDayCalendar,
  events: readonly CalendarEvent[],
): DayInfo {
  const kinds = [...new Set(eventsOn(events, date).map((event) => event.kind))];
  const isWeekend = calendar.isWeekend(date);
  return {
    date,
    weekday: isoWeekday(date),
    isWeekend,
    isHoliday: calendar.isHoliday(date),
    isClassDay: calendar.isClassDay(date),
    kinds,
    tint: kinds[0] ?? (isWeekend ? 'weekend' : null),
  };
}
