// ONB-F-002: the semesters a student can pick, and the term that goes with their choice.
import type { TermRecord } from '../academics/types';
import { assertIsoDate, type IsoDate } from '../dates/local';

/** Semester numbers that have at least one published term, ascending. */
export function availableSemesters(
  terms: readonly Pick<TermRecord, 'semesterNumber' | 'status'>[],
): number[] {
  const semesters = new Set(
    terms.filter((term) => term.status === 'published').map((term) => term.semesterNumber),
  );
  return [...semesters].sort((a, b) => a - b);
}

/** The item that beats every other one by `better`, or null for an empty list. */
function best<T>(items: readonly T[], better: (a: T, b: T) => boolean): T | null {
  let found: T | null = null;
  for (const item of items) {
    if (found === null || better(item, found)) found = item;
  }
  return found;
}

/**
 * The term for a chosen semester (ONB-F-002): among its published terms, the one whose dates
 * contain `today`, else the next one to start. When every term has ended, the most recent one
 * is used, so a student who joins late can still set up their semester. Null when the semester
 * has no published term.
 */
export function termForSemester<
  T extends Pick<TermRecord, 'semesterNumber' | 'startsOn' | 'endsOn' | 'status'>,
>(terms: readonly T[], semester: number, today: IsoDate): T | null {
  assertIsoDate(today);
  const candidates = terms.filter(
    (term) => term.status === 'published' && term.semesterNumber === semester,
  );
  const current = best(
    candidates.filter((term) => term.startsOn <= today && today <= term.endsOn),
    (a, b) => a.startsOn > b.startsOn,
  );
  const upcoming = best(
    candidates.filter((term) => term.startsOn > today),
    (a, b) => a.startsOn < b.startsOn,
  );
  const latestPast = best(
    candidates.filter((term) => term.endsOn < today),
    (a, b) => a.endsOn > b.endsOn,
  );
  return current ?? upcoming ?? latestPast;
}
