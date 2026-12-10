// ACAD-F-002: moving to the next semester.
import { type IsoDate, addDays, minDate } from '../dates/iso-date';
import type { TermRecord } from './types';

/** "Later" hides the Home card for 3 days (ACAD-F-002). */
export const SEMESTER_MOVE_SNOOZE_DAYS = 3;
/** The card can show up to 14 days before the next term starts. */
const OFFER_DAYS_BEFORE_NEXT_TERM = 14;

/**
 * The published term for the semester after `current`, in the same programme. If several
 * sessions have one, the earliest that starts after the current term wins.
 */
export function nextTermFor<T extends TermRecord>(
  terms: readonly T[],
  current: TermRecord,
): T | null {
  const [next] = terms
    .filter(
      (term) =>
        term.status === 'published' &&
        term.programmeId === current.programmeId &&
        term.semesterNumber === current.semesterNumber + 1 &&
        term.startsOn > current.startsOn,
    )
    .sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  return next ?? null;
}

/**
 * The first day the move is offered: the day after the current term ends, or 14 days before the
 * next term starts, whichever comes first. MCA Semester I: 18 Dec 2026.
 */
export function semesterMoveOfferedFrom(current: TermRecord, next: TermRecord): IsoDate {
  return minDate(addDays(current.endsOn, 1), addDays(next.startsOn, -OFFER_DAYS_BEFORE_NEXT_TERM));
}

export interface SemesterMoveOffer<T extends TermRecord = TermRecord> {
  nextTerm: T;
  offeredFrom: IsoDate;
}

/**
 * Whether Home shows "Semester II starts on Mon, 4 Jan. Set up your new subjects." today. Null
 * when there's no next published term, it's too early, or "Later" was tapped less than 3 days
 * ago (`snoozedUntil` is the day the card may return). Settings › Academics › "Move to the next
 * semester" uses the same rule without the snooze.
 */
export function semesterMoveOffer<T extends TermRecord>(input: {
  terms: readonly T[];
  currentTermId: string | null;
  today: IsoDate;
  snoozedUntil?: IsoDate | null;
}): SemesterMoveOffer<T> | null {
  const current = input.terms.find((term) => term.id === input.currentTermId);
  if (!current) return null;
  const nextTerm = nextTermFor(input.terms, current);
  if (!nextTerm) return null;
  const offeredFrom = semesterMoveOfferedFrom(current, nextTerm);
  if (input.today < offeredFrom) return null;
  if (input.snoozedUntil && input.today < input.snoozedUntil) return null;
  return { nextTerm, offeredFrom };
}

/** The day the card comes back after "Later". */
export function snoozeSemesterMove(today: IsoDate): IsoDate {
  return addDays(today, SEMESTER_MOVE_SNOOZE_DAYS);
}

/**
 * The subjects to archive when moving: the old term's active subjects. They're archived, never
 * deleted, so their marks stay (ACAD-F-002).
 */
export function subjectsToArchive<S extends { termId: string | null; archivedAt: string | null }>(
  subjects: readonly S[],
  oldTermId: string,
): S[] {
  return subjects.filter((subject) => subject.termId === oldTermId && subject.archivedAt === null);
}

const ROMAN: readonly [number, string][] = [
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];

/** Semester numbers as Roman numerals ("Semester II"), 1 to 39. */
export function toRoman(n: number): string {
  if (!Number.isInteger(n) || n < 1 || n > 39) throw new RangeError(`No numeral for ${String(n)}`);
  let rest = n;
  let out = '';
  for (const [value, numeral] of ROMAN) {
    while (rest >= value) {
      out += numeral;
      rest -= value;
    }
  }
  return out;
}
