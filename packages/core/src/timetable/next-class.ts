// next(now) for the Home "Next class" card (spec 5.4, 8.3).
import { type LocalTime, toMinutes } from '../dates/local-time';
import { compareByTime } from './slots';
import type { DayClass } from './types';

export interface NextClass {
  entry: DayClass;
  /** True when the class has started: the card reads "Now: DSA, B201, until 11:00". */
  inProgress: boolean;
}

/**
 * next(now): the first class today with `now < endsAt`, which may be in progress (spec 5.4).
 * `entries` is today's effective timetable; cancelled classes are skipped. Null when nothing is
 * left today.
 */
export function nextClass(entries: readonly DayClass[], now: LocalTime): NextClass | null {
  const minutes = toMinutes(now);
  const entry = entries
    .filter((e) => !e.cancelled)
    .sort(compareByTime)
    .find((e) => minutes < toMinutes(e.endsAt));
  if (!entry) return null;
  return { entry, inProgress: toMinutes(entry.startsAt) <= minutes };
}
