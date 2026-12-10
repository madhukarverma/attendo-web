// Which mascot line to show for a date on Home and Classes (spec 5.5, HOME-F-003). The words
// live in apps/web/messages/en.json (spec 4.7); this picks the case and its values.
import { type IsoDate, type Weekday, addDays, daysBetween, isoWeekday } from '../dates/iso-date';
import { compareEvents, eventsOn } from './events';
import type { CalendarEvent } from './types';

/** "(day x of y)" for an event longer than one day. */
export interface DayOfSpan {
  x: number;
  y: number;
}

export type MascotLine =
  | { case: 'classes_start' }
  | { case: 'classes_end' }
  | { case: 'holiday'; title: string }
  | { case: 'exam'; title: string; day: DayOfSpan | null }
  /** `title` already has its first letter lowercased: "Reminder: last date for I CCM." */
  | { case: 'deadline'; title: string }
  | { case: 'event'; title: string; day: DayOfSpan | null }
  | { case: 'weekend' }
  /** "Heads up: {title} tomorrow." when `inDays` is 1, else "in {inDays} days". */
  | { case: 'upcoming'; title: string; inDays: number };

/** How far ahead the "upcoming" line looks (spec 5.5). */
export const UPCOMING_WITHIN_DAYS = 3;

function dayOfSpan(event: CalendarEvent, date: IsoDate): DayOfSpan | null {
  const y = daysBetween(event.startsOn, event.endsOn) + 1;
  return y > 1 ? { x: daysBetween(event.startsOn, date) + 1, y } : null;
}

/** Lowercases the first character, for the deadline line. */
export function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/**
 * The mascot line for a date (spec 5.5):
 * 1. the highest-priority event covering the date;
 * 2. otherwise the weekend line on a weekend day;
 * 3. otherwise the nearest event starting within the next 3 days;
 * 4. otherwise null (no line).
 */
export function mascotLine(
  date: IsoDate,
  events: readonly CalendarEvent[],
  weekendDays: readonly Weekday[],
): MascotLine | null {
  const [top] = eventsOn(events, date);
  if (top) {
    switch (top.kind) {
      case 'classes_start':
      case 'classes_end':
        return { case: top.kind };
      case 'holiday':
        return { case: 'holiday', title: top.title };
      case 'deadline':
        return { case: 'deadline', title: lowerFirst(top.title) };
      case 'exam':
      case 'event':
        return { case: top.kind, title: top.title, day: dayOfSpan(top, date) };
    }
  }
  if (weekendDays.includes(isoWeekday(date))) return { case: 'weekend' };

  const horizon = addDays(date, UPCOMING_WITHIN_DAYS);
  const [next] = events
    .filter((event) => event.startsOn > date && event.startsOn <= horizon)
    .sort((a, b) => a.startsOn.localeCompare(b.startsOn) || compareEvents(a, b));
  if (next)
    return { case: 'upcoming', title: next.title, inDays: daysBetween(date, next.startsOn) };
  return null;
}
