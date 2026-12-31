// HOME-F-003: which line stands above Home's cards and in Classes for a date (spec 5.5). The app
// has the words (4.7); this gives the case and what goes into it.
import { addDays, daysBetween, isWeekend, type IsoDate } from '../dates/local';
import { dayPlan, type StudentDays } from './day-plan';
import { byStart, eventsOn, type CalendarEvent } from './events';

/** "(day 2 of 3)". */
export interface DayOf {
  day: number;
  of: number;
}

export type MascotLine =
  | { line: 'classes_start' | 'classes_end' | 'weekend' }
  | { line: 'holiday' | 'deadline'; title: string }
  /** `dayOf`: null for an event of one day. */
  | { line: 'exam' | 'event'; title: string; dayOf: DayOf | null }
  /** The event starts tomorrow when `inDays` is 1. */
  | { line: 'upcoming'; title: string; inDays: number };

/** How far ahead "Heads up" looks. */
const UPCOMING_DAYS = 3;

/**
 * The title inside a sentence: "Last date for I CCM" becomes "last date for I CCM". A word such as
 * "DBMS" keeps its capitals (Stage 3 clarification v).
 */
function insideSentence(title: string): string {
  return title.replace(/^\p{Lu}(?=\p{Ll})/u, (letter) => letter.toLowerCase());
}

function dayOf({ startsOn, endsOn }: CalendarEvent, date: IsoDate): DayOf | null {
  if (startsOn === endsOn) return null;
  return { day: daysBetween(startsOn, date) + 1, of: daysBetween(startsOn, endsOn) + 1 };
}

function lineOf(event: CalendarEvent, date: IsoDate): MascotLine {
  const { kind, title } = event;
  switch (kind) {
    case 'classes_start':
    case 'classes_end':
      return { line: kind };
    case 'holiday':
      return { line: kind, title };
    case 'deadline':
      return { line: kind, title: insideSentence(title) };
    case 'exam':
    case 'event':
      return { line: kind, title, dayOf: dayOf(event, date) };
  }
}

/**
 * 5.5's line: the date's most important event; without one, the weekend, unless the student has
 * classes then (Stage 3 clarification i); then the next event within 3 days; or none (null).
 */
export function mascotLine(date: IsoDate, days: StudentDays): MascotLine | null {
  const { weekendDays, events } = days;
  const [event] = eventsOn(events, date);
  if (event !== undefined) return lineOf(event, date);
  if (isWeekend(date, weekendDays) && dayPlan(date, days).noClasses !== null) {
    return { line: 'weekend' };
  }
  const last = addDays(date, UPCOMING_DAYS);
  const [next] = events.filter(({ startsOn }) => date < startsOn && startsOn <= last).sort(byStart);
  if (next === undefined) return null;
  return { line: 'upcoming', title: next.title, inDays: daysBetween(date, next.startsOn) };
}
