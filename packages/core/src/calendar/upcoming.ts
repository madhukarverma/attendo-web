// The Home "Exams" card: exams and deadlines in the next 14 days (spec 8.3).
import { type IsoDate, addDays, daysBetween } from '../dates/iso-date';
import { compareEvents } from './events';
import type { CalendarEvent } from './types';

export const EXAMS_CARD_DAYS = 14;

export interface UpcomingEvent<T extends CalendarEvent = CalendarEvent> {
  event: T;
  /** 0 when it has started (or starts today), else days until it starts. */
  startsInDays: number;
}

/**
 * Exams and deadlines that touch [today, today + days]: ones already running are included. Sorted
 * by start date, exams before deadlines on the same day.
 */
export function upcomingExams<T extends CalendarEvent>(
  events: readonly T[],
  today: IsoDate,
  days: number = EXAMS_CARD_DAYS,
): UpcomingEvent<T>[] {
  const until = addDays(today, days);
  return events
    .filter(
      (event) =>
        (event.kind === 'exam' || event.kind === 'deadline') &&
        event.endsOn >= today &&
        event.startsOn <= until,
    )
    .sort((a, b) => a.startsOn.localeCompare(b.startsOn) || compareEvents(a, b))
    .map((event) => ({ event, startsInDays: Math.max(0, daysBetween(today, event.startsOn)) }));
}
