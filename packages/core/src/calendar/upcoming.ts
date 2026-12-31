// Home's "Exams" card (HOME-F-002): exams and deadlines of the next 14 days (spec 8.3).
import { addDays, daysBetween, type IsoDate } from '../dates/local';
import { byStart, type CalendarEvent } from './events';

const CARD_DAYS = 14;

export interface UpcomingEvent<E> {
  event: E;
  /** Until it starts; 0 for one that has started. */
  inDays: number;
}

/**
 * The exams and deadlines from today to 14 days ahead, by their start; what already runs counts,
 * the student's own like the college's (Stage 3 clarification f).
 */
export function upcomingExams<E extends CalendarEvent>(
  events: readonly E[],
  today: IsoDate,
): UpcomingEvent<E>[] {
  const last = addDays(today, CARD_DAYS);
  return events
    .filter(
      ({ kind, startsOn, endsOn }) =>
        (kind === 'exam' || kind === 'deadline') && today <= endsOn && startsOn <= last,
    )
    .sort(byStart)
    .map((event) => ({ event, inDays: Math.max(0, daysBetween(today, event.startsOn)) }));
}
