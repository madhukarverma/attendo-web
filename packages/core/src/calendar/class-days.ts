// The days with classes (spec 5.5): when they start and end, the weekend and the holidays.
import { isWeekend, type IsoDate } from '../dates/local';
import { eventsOn, type CalendarEvent, type CalendarKind } from './events';

/** What says which days are off. */
export interface CollegeDays {
  /** The college's, 1 for Monday to 7 for Sunday. */
  weekendDays: readonly number[];
  /** Every event the student sees: their own holidays count too. */
  events: readonly CalendarEvent[];
}

/** `holiday` goes before `weekend`: it has a name. */
export type DayOff = 'holiday' | 'weekend';

/** What the college's own events say about the session; null for what they don't. */
export interface SessionDates {
  /** The first day of classes. */
  classesStart: IsoDate | null;
  /** The last one. */
  classesEnd: IsoDate | null;
  /** The last day of its exams or its classes, whichever is later (clarification u). */
  semesterEnd: IsoDate | null;
}

/** 5.5's dates. The student's own events never move them (Stage 3 clarification h). */
export function sessionDates(events: readonly CalendarEvent[]): SessionDates {
  const days = (end: 'startsOn' | 'endsOn', ...kinds: CalendarKind[]) =>
    events
      .filter(({ source, kind }) => source === 'official' && kinds.includes(kind))
      .map((event) => event[end])
      .sort();
  return {
    classesStart: days('startsOn', 'classes_start').at(0) ?? null,
    classesEnd: days('endsOn', 'classes_end').at(-1) ?? null,
    semesterEnd: days('endsOn', 'exam', 'classes_end').at(-1) ?? null,
  };
}

/** Why a date is off (5.5's isHoliday); null when it isn't. Classes tints its strip by it (8.4). */
export function dayOff(date: IsoDate, { weekendDays, events }: CollegeDays): DayOff | null {
  if (eventsOn(events, date).some(({ kind }) => kind === 'holiday')) return 'holiday';
  return isWeekend(date, weekendDays) ? 'weekend' : null;
}

/**
 * Whether the session's classes haven't started on a date, or have ended. Null while they run,
 * and always when the college's calendar doesn't give both ends (5.5).
 */
export function outsideClasses(
  date: IsoDate,
  events: readonly CalendarEvent[],
): 'notStarted' | 'ended' | null {
  const { classesStart, classesEnd } = sessionDates(events);
  if (classesStart === null || classesEnd === null) return null;
  if (date < classesStart) return 'notStarted';
  return date > classesEnd ? 'ended' : null;
}
