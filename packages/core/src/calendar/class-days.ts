// Weekends, holidays and class days (spec 5.5).
import {
  type IsoDate,
  type Weekday,
  eachDate,
  isWithin,
  isoWeekday,
  toEpochDay,
} from '../dates/iso-date';
import type { CalendarEvent } from './types';

/** Where the session's classes and exams start and end, from its official events. */
export interface SessionBounds {
  /** The first classes_start event's date. */
  classesStart: IsoDate | null;
  /** The last classes_end event's end date. */
  classesEnd: IsoDate | null;
  /** The last exam's end, or else classes_end (spec 5.5, day strip range). */
  semesterEnd: IsoDate | null;
}

/**
 * Reads the session bounds from the official events the student sees. Class group and personal
 * events never move the bounds.
 */
export function sessionBounds(events: readonly CalendarEvent[]): SessionBounds {
  let classesStart: IsoDate | null = null;
  let classesEnd: IsoDate | null = null;
  let lastExamEnd: IsoDate | null = null;
  for (const event of events) {
    if (event.source !== 'official') continue;
    if (
      event.kind === 'classes_start' &&
      (classesStart === null || event.startsOn < classesStart)
    ) {
      classesStart = event.startsOn;
    } else if (event.kind === 'classes_end' && (classesEnd === null || event.endsOn > classesEnd)) {
      classesEnd = event.endsOn;
    } else if (event.kind === 'exam' && (lastExamEnd === null || event.endsOn > lastExamEnd)) {
      lastExamEnd = event.endsOn;
    }
  }
  return { classesStart, classesEnd, semesterEnd: lastExamEnd ?? classesEnd };
}

export interface ClassDayInput {
  /** The institution's `weekend_days` (NIT Trichy: 6 and 7). */
  weekendDays: readonly Weekday[];
  /** Every event the student sees. Holidays from any source count. */
  events: readonly CalendarEvent[];
  /** From sessionBounds(). */
  classesStart: IsoDate | null;
  classesEnd: IsoDate | null;
}

export interface ClassDayCalendar {
  isWeekend(date: IsoDate): boolean;
  /** isHoliday(d): a weekend day, or any holiday event covers d (spec 5.5). */
  isHoliday(date: IsoDate): boolean;
  /**
   * isClassDay(d): between classes_start and classes_end (both included) and not a holiday, when
   * the session has both; otherwise just not a holiday (spec 5.5).
   */
  isClassDay(date: IsoDate): boolean;
}

/** Builds the class-day checks once, so walking a whole term stays cheap. */
export function classDayCalendar(input: ClassDayInput): ClassDayCalendar {
  const weekend = new Set<number>(input.weekendDays);
  const holidays = new Set<number>();
  for (const event of input.events) {
    if (event.kind !== 'holiday') continue;
    for (const date of eachDate(event.startsOn, event.endsOn)) holidays.add(toEpochDay(date));
  }
  const { classesStart, classesEnd } = input;
  const isWeekend = (date: IsoDate): boolean => weekend.has(isoWeekday(date));
  const isHoliday = (date: IsoDate): boolean => isWeekend(date) || holidays.has(toEpochDay(date));
  return {
    isWeekend,
    isHoliday,
    isClassDay(date) {
      if (isHoliday(date)) return false;
      if (classesStart === null || classesEnd === null) return true;
      return isWithin(date, classesStart, classesEnd);
    },
  };
}

/** How many class days fall in [from, to]. */
export function countClassDays(calendar: ClassDayCalendar, from: IsoDate, to: IsoDate): number {
  return eachDate(from, to).filter((date) => calendar.isClassDay(date)).length;
}
