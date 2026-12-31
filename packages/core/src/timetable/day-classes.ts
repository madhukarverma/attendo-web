// A day's classes on Home and in Classes (spec 5.4, 8.3, 8.4). They come from the day's plan
// (calendar/day-plan.ts), in order: the timetable alone doesn't know about holidays.
import type { LocalTime } from '../dates/local';
import type { SlotTimes } from './slots';

export interface NextClass<S> {
  slot: S;
  /** It has begun: "Now: DSA, B201, until 11:00 AM", not "Next: DSA at 10:00 AM in B201". */
  running: boolean;
}

/** 5.4's next(now): the first of today's classes that isn't over; null once all of them are. */
export function nextClass<S extends SlotTimes>(
  classes: readonly S[],
  now: LocalTime,
): NextClass<S> | null {
  const slot = classes.find(({ endsAt }) => now < endsAt);
  return slot === undefined ? null : { slot, running: slot.startsAt <= now };
}

/**
 * "3 classes today, 1 marked" (HOME-F-002): how many of the day's classes have a mark. A
 * subject's mark covers all of its classes that day (Stage 3 clarification d).
 */
export function countMarked(
  classes: readonly { subjectId: string }[],
  markedSubjects: ReadonlySet<string>,
): number {
  return classes.filter(({ subjectId }) => markedSubjects.has(subjectId)).length;
}

export interface DaySubjects<R, S> {
  /** What the day asks about, in List and in Swipe: each subject once, with its classes. */
  listed: { row: R; classes: S[] }[];
  /** Under "Not on today's timetable (N)". */
  folded: R[];
}

/**
 * 8.4's order for a day. The subjects with classes come first, in class order; one with two has
 * one row, with both times (Stage 3 clarification b). The others are folded. On a day without
 * classes nothing is: every subject is listed, in the order they came in (clarification c).
 */
export function daySubjects<R extends { id: string }, S extends { subjectId: string }>(
  rows: readonly R[],
  classes: readonly S[],
): DaySubjects<R, S> {
  const listed = [...new Set(classes.map(({ subjectId }) => subjectId))].flatMap((id) => {
    const row = rows.find((one) => one.id === id);
    return row ? [{ row, classes: classes.filter(({ subjectId }) => subjectId === id) }] : [];
  });
  if (listed.length === 0) return { listed: rows.map((row) => ({ row, classes: [] })), folded: [] };
  return { listed, folded: rows.filter((row) => !listed.some((one) => one.row.id === row.id)) };
}
