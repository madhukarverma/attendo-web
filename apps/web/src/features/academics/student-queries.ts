import type { CourseRecord, IsoDate } from '@attendo/core';
import { queryOptions, skipToken } from '@tanstack/react-query';

// The student and their college as shared data (spec 4.6, ADR-0008; Stage 2 clarification t): what
// every screen of the app needs beside the student's own rows, read by the browser and kept on the
// device. Their name and current term are fresh for 60 seconds (the client's default); the
// college's rules, and the programme's courses and terms, for 24 hours (PERF-N-008). What asks the
// server (student-data.ts) loads with the first request. A change to these shapes takes one more on
// SHAPE in lib/sync/shared-data.ts.

const DAY_MS = 24 * 60 * 60 * 1000;

export interface Student {
  displayName: string;
  institutionId: string | null;
  programmeId: string | null;
  /** The current term; null until a semester is chosen, or once it is no longer published. */
  term: { id: string; semester: number; startsOn: IsoDate; endsOn: IsoDate } | null;
}

export interface College {
  /** Its time zone, such as Asia/Kolkata: the dates that matter are the college's (0.6). */
  timezone: string;
  /** 1 for Monday to 7 for Sunday. */
  weekendDays: number[];
  minAttendancePercent: number;
  /** The programme's: for their short names (5.2), and to add one as a subject (8.4). */
  courses: CourseRecord[];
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

/** The programme's published terms: what comes after the student's own (ACAD-F-002). */
export function termsQuery(userId: string, programmeId: string | null) {
  return queryOptions({
    queryKey: ['terms', programmeId],
    queryFn:
      programmeId === null ? skipToken : async () => (await load()).fetchTerms(userId, programmeId),
    staleTime: DAY_MS,
  });
}
