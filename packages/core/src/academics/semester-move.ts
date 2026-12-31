// Moving to the next semester (ACAD-F-002): from which day it is offered, and to which term.
import { addDays, type IsoDate } from '../dates/local';
import { termForSemester } from '../onboarding/terms';
import type { TermRecord } from './types';

/** From so long before the next term starts, if the current one hasn't ended by then. */
const DAYS_BEFORE_NEXT_TERM = 14;
/** "Later" hides Home's card for so long. */
const LATER_DAYS = 3;

export interface SemesterMoveInput<T extends TermRecord> {
  /** The programme's terms. */
  terms: readonly T[];
  currentTermId: string | null;
  /** The college's date (0.6). */
  today: IsoDate;
}

/**
 * The published term a student can move to today: the next semester's, one that starts after their
 * own did, as the semester picker would choose it. Null while there is none, or too early. MCA
 * Semester I: from 18 Dec 2026, the day after it ends.
 */
export function semesterMoveOffer<T extends TermRecord>({
  terms,
  currentTermId,
  today,
}: SemesterMoveInput<T>): T | null {
  const current = terms.find((term) => term.id === currentTermId);
  if (current === undefined) return null;
  const next = termForSemester(
    terms.filter(
      (term) => term.programmeId === current.programmeId && term.startsOn > current.startsOn,
    ),
    current.semesterNumber + 1,
    today,
  );
  if (next === null) return null;
  const tooEarly =
    today <= current.endsOn && today < addDays(next.startsOn, -DAYS_BEFORE_NEXT_TERM);
  return tooEarly ? null : next;
}

/** Whether Home still leaves the offer out, since the student said "Later" on the day `laterOn`. */
export function semesterMovePutOff(laterOn: IsoDate, today: IsoDate): boolean {
  return today < addDays(laterOn, LATER_DAYS);
}
