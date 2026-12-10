// Calendar events: validation, audience and lookups by date (spec 5.5, CAL-F-002).
import { type IsoDate, isIsoDate, isWithin } from '../dates/iso-date';
import type { CalendarEvent, CalendarKind, InstitutionEvent, StudentScope } from './types';

/** Error code CAL-411: "End date must be on or after the start date." (spec 17). */
export type EventError = 'CAL-411';

/** Checks a personal event's dates before it's saved (CAL-F-002). */
export function validateEventDates(startsOn: IsoDate, endsOn: IsoDate): EventError | null {
  if (!isIsoDate(startsOn) || !isIsoDate(endsOn)) return 'CAL-411';
  return endsOn >= startsOn ? null : 'CAL-411';
}

/**
 * Event priority for a date (spec 5.5): holiday > exam > classes_start / classes_end > event >
 * deadline. Lower number wins.
 */
export const KIND_PRIORITY: Readonly<Record<CalendarKind, number>> = {
  holiday: 0,
  exam: 1,
  classes_start: 2,
  classes_end: 2,
  event: 3,
  deadline: 4,
};

/** Priority, then the earlier start, then the shorter span, then the title. */
export function compareEvents(a: CalendarEvent, b: CalendarEvent): number {
  return (
    KIND_PRIORITY[a.kind] - KIND_PRIORITY[b.kind] ||
    a.startsOn.localeCompare(b.startsOn) ||
    a.endsOn.localeCompare(b.endsOn) ||
    a.title.localeCompare(b.title)
  );
}

export function covers(event: Pick<CalendarEvent, 'startsOn' | 'endsOn'>, date: IsoDate): boolean {
  return isWithin(date, event.startsOn, event.endsOn);
}

/** The events covering a date, highest priority first (the day's agenda, CAL-F-001). */
export function eventsOn<T extends CalendarEvent>(events: readonly T[], date: IsoDate): T[] {
  return events.filter((event) => covers(event, date)).sort(compareEvents);
}

/**
 * Events a student sees (spec 5.5): published institution events whose programme is null or
 * theirs, whose session is null or their current term's, and whose semesters are null or include
 * their term's semester. Draft rows never reach here: RLS hides them (6.7).
 */
export function visibleEvents<T extends InstitutionEvent>(
  events: readonly T[],
  scope: StudentScope,
): T[] {
  return events.filter(
    (event) =>
      (event.programmeId === null || event.programmeId === scope.programmeId) &&
      (event.session === null || event.session === scope.session) &&
      (event.semesters === null || event.semesters.includes(scope.semester)),
  );
}
