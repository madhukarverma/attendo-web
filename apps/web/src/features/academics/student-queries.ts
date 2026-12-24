import type { IsoDate } from '@attendo/core';
import { queryOptions, skipToken } from '@tanstack/react-query';

// The student and their college as shared data (spec 4.6, ADR-0008; Stage 2 clarification t): what
// every screen of the app needs beside the student's own rows, read by the browser and kept on the
// device. Their name and current term are fresh for 60 seconds (the client's default); the
// college's rules and its courses' short names for 24 hours (PERF-N-008). What asks the server
// (student-data.ts) loads with the first request. A change to these shapes takes one more on SHAPE
// in lib/sync/shared-data.ts.

const DAY_MS = 24 * 60 * 60 * 1000;

export interface Student {
  displayName: string;
  institutionId: string | null;
  programmeId: string | null;
  /** The current term; null until a semester is chosen, or once it is no longer published. */
  term: { id: string; startsOn: IsoDate; endsOn: IsoDate } | null;
}

export interface College {
  /** Its time zone, such as Asia/Kolkata: the dates that matter are the college's (0.6). */
  timezone: string;
  /** 1 for Monday to 7 for Sunday. */
  weekendDays: number[];
  minAttendancePercent: number;
  /** The programme's courses by ID, each with its own short name if it has one (5.2). */
  shortNames: Record<string, string | null>;
}

const load = () => import('./student-data');

export function studentQuery(userId: string) {
  return queryOptions({
    queryKey: ['student', userId],
    queryFn: async () => (await load()).fetchStudent(userId),
  });
}

/** Asks nothing until the student has a college and a programme. */
export function collegeQuery(
  userId: string,
  institutionId: string | null,
  programmeId: string | null,
) {
  return queryOptions({
    queryKey: ['college', institutionId, programmeId],
    queryFn:
      institutionId === null || programmeId === null
        ? skipToken
        : async () => (await load()).fetchCollege(userId, institutionId, programmeId),
    staleTime: DAY_MS,
  });
}
