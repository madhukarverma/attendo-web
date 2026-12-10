// Spec 5.10 projection: "At your current rate you'll finish at Y%" (plan D6, D12).
import { dayNumber, isoDate, isoWeekday, startOfIsoWeek } from './dates';
import { displayPercent, meetsTarget } from './format';
import type { AttendanceSnapshot } from './snapshot';
import type { TrendMark } from './trend';

/** Spec 5.10: a projection is shown only from 5 held sessions. */
export const PROJECTION_MIN_HELD = 5;

/** Plan D12: the current rate comes from this many ISO weeks, the current one included. */
export const RECENT_WEEKS = 4;

/** Present and held sessions over some span of marks. */
export interface RateSample {
  readonly present: number;
  readonly held: number;
}

/**
 * Plan D12: present and held sessions over the last 4 ISO weeks, from the Monday three weeks
 * before this week's Monday up to today. Cancelled marks aren't held; marks after today are
 * ignored.
 */
export function recentSample(marks: readonly TrendMark[], today: string): RateSample {
  const last = dayNumber(today);
  const first = startOfIsoWeek(last) - 7 * (RECENT_WEEKS - 1);
  let present = 0;
  let held = 0;
  for (const mark of marks) {
    const day = dayNumber(mark.date);
    if (day < first || day > last || mark.status === 'cancelled') {
      continue;
    }
    held += mark.sessions;
    if (mark.status === 'present') {
      present += mark.sessions;
    }
  }
  return { present, held };
}

export interface TimetableSlotDay {
  /** ISO weekday, Monday = 1 (spec 5.4). */
  readonly weekday: number;
}

/**
 * Spec 5.10 expected remaining sessions without lecture hours: the subject's timetable slots on
 * class days from tomorrow to classes_end. Pass the subject's own slots and the 5.5 isClassDay
 * test for the student's term (plan clarification b). Null when classes_end is unknown.
 */
export function remainingFromTimetable(
  slots: readonly TimetableSlotDay[],
  today: string,
  classesEnd: string | null,
  isClassDay: (isoDate: string) => boolean,
): number | null {
  if (classesEnd === null) {
    return null;
  }
  const slotsPerWeekday = new Map<number, number>();
  for (const slot of slots) {
    slotsPerWeekday.set(slot.weekday, (slotsPerWeekday.get(slot.weekday) ?? 0) + 1);
  }
  let remaining = 0;
  const end = dayNumber(classesEnd);
  for (let day = dayNumber(today) + 1; day <= end; day += 1) {
    const count = slotsPerWeekday.get(isoWeekday(day)) ?? 0;
    if (count > 0 && isClassDay(isoDate(day))) {
      remaining += count;
    }
  }
  return remaining;
}

export interface Projection {
  /** Expected remaining sessions used. */
  readonly remaining: number;
  readonly source: 'lecture_hours' | 'timetable';
  /** Where r came from: the last 4 weeks, or the whole term when they hold under 5 sessions. */
  readonly rateFrom: 'recent' | 'term';
  /** Projected final percent, full precision. */
  readonly percent: number;
  /** Y in "you'll finish at Y%": a whole number with the 5.1 list rule. */
  readonly display: string;
  /** Adds "(below {target}%)". */
  readonly belowTarget: boolean;
}

/**
 * Spec 5.10: projected = (present + r × remaining) / (held + remaining) × 100.
 * - r is the rate over the last 4 weeks (recentSample) when they hold at least 5 sessions, else
 *   present / held over the term (plan D12: with the term's rate the projection always equals
 *   the current percent, so it could never warn anyone).
 * - remaining is lecturesLeft when the subject has lecture hours, else the timetable count.
 * Null (projection hidden) below 5 held sessions or when neither source is known.
 */
export function projection(
  snapshot: AttendanceSnapshot,
  timetableRemaining: number | null,
  recent: RateSample | null,
): Projection | null {
  const { present, held, lecturesLeft, targetPercent } = snapshot;
  if (held < PROJECTION_MIN_HELD) {
    return null;
  }
  const source = lecturesLeft === null ? 'timetable' : 'lecture_hours';
  const remaining = lecturesLeft ?? timetableRemaining;
  if (remaining === null) {
    return null;
  }
  const useRecent = recent !== null && recent.held >= PROJECTION_MIN_HELD;
  const rate = useRecent ? recent.present / recent.held : present / held;
  const percent = ((present + rate * remaining) / (held + remaining)) * 100;
  const onTrack = meetsTarget(percent, targetPercent);
  return {
    remaining,
    source,
    rateFrom: useRecent ? 'recent' : 'term',
    percent,
    display: displayPercent(percent, 0, onTrack),
    belowTarget: !onTrack,
  };
}
