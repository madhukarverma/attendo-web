import type { CalendarEvent } from '@attendo/core';
import { queryOptions, skipToken } from '@tanstack/react-query';

// The college's calendar as shared data (spec 4.6, ADR-0008): the events of the student's term that
// are for them (5.5), kept on the device and fresh for 24 hours (PERF-N-008). What asks the server
// (event-data.ts) loads with the first request. A change to this shape takes one more on SHAPE in
// lib/sync/shared-data.ts.

const DAY_MS = 24 * 60 * 60 * 1000;

/** An event of the calendar, the college's or the student's own. */
export interface StudentEvent extends CalendarEvent {
  id: string;
  note: string | null;
}

/** Whose events these are: the student's college, programme and current term. */
export interface CollegePlace {
  institutionId: string;
  programmeId: string;
  term: { id: string; semester: number };
}

/** Asks nothing without a term. */
export function collegeEventsQuery(userId: string, place: CollegePlace | null) {
  return queryOptions({
    queryKey: ['college-events', place?.institutionId, place?.programmeId, place?.term.id],
    queryFn:
      place === null
        ? skipToken
        : async () => (await import('./event-data')).fetchCollegeEvents(userId, place),
    staleTime: DAY_MS,
  });
}
