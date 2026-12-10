// Personal timetable rules (spec 5.4, TT-F-001).
import { type IsoDate, type Weekday, isoWeekday } from '../dates/iso-date';
import { type LocalTime, compareTimes, isLocalTime, toMinutes } from '../dates/local-time';
import type { DayClass, Slot, SlotTimes } from './types';

/** Error code TT-401: "Start time must be before end time." (spec 17). */
export type SlotError = 'TT-401';

/** Checks a slot before it's saved: TT-401 unless both times are valid and `startsAt < endsAt`. */
export function validateSlotTimes(startsAt: LocalTime, endsAt: LocalTime): SlotError | null {
  if (!isLocalTime(startsAt) || !isLocalTime(endsAt)) return 'TT-401';
  return toMinutes(startsAt) < toMinutes(endsAt) ? null : 'TT-401';
}

/** Sort order for one day: by start, then by end (spec 5.4 on(date)). */
export function compareByTime(
  a: Pick<SlotTimes, 'startsAt' | 'endsAt'>,
  b: Pick<SlotTimes, 'startsAt' | 'endsAt'>,
): number {
  return compareTimes(a.startsAt, b.startsAt) || compareTimes(a.endsAt, b.endsAt);
}

/** on(date): the slots on the date's weekday, sorted by start, then end (spec 5.4). */
export function slotsOn<T extends SlotTimes>(slots: readonly T[], date: IsoDate): T[] {
  const weekday = isoWeekday(date);
  return slots.filter((slot) => slot.weekday === weekday).sort(compareByTime);
}

/** overlaps(a, b): same weekday, and each starts before the other ends (spec 5.4). */
export function overlaps(a: SlotTimes, b: SlotTimes): boolean {
  return (
    a.weekday === b.weekday &&
    toMinutes(a.startsAt) < toMinutes(b.endsAt) &&
    toMinutes(b.startsAt) < toMinutes(a.endsAt)
  );
}

/**
 * The saved slots a new or edited slot overlaps, sorted by time, for the warning
 * "Overlaps with DSA 10:00 to 11:00". Saving is still allowed (spec 5.4). The slot being edited
 * (same id) is ignored.
 */
export function findOverlaps<T extends SlotTimes & { id: string }>(
  candidate: SlotTimes & { id?: string },
  saved: readonly T[],
): T[] {
  return saved
    .filter((slot) => slot.id !== candidate.id && overlaps(candidate, slot))
    .sort(compareByTime);
}

/** The effective timetable of a date from personal slots only (spec 5.4 step 1). */
export function personalDay(slots: readonly Slot[], date: IsoDate): DayClass[] {
  return slotsOn(slots, date).map((slot) => ({
    ref: { table: 'timetable_slots', id: slot.id },
    source: 'personal',
    subjectId: slot.subjectId,
    startsAt: slot.startsAt,
    endsAt: slot.endsAt,
    room: slot.room,
    cancelled: false,
    change: null,
  }));
}

const WEEKDAYS: readonly Weekday[] = [1, 2, 3, 4, 5];

/**
 * The columns of the week grid (TT-F-001): Monday to Friday, plus Saturday and Sunday only when
 * they have slots.
 */
export function visibleWeekdays(slots: readonly Pick<Slot, 'weekday'>[]): Weekday[] {
  const days = [...WEEKDAYS];
  if (slots.some((slot) => slot.weekday === 6)) days.push(6);
  if (slots.some((slot) => slot.weekday === 7)) days.push(7);
  return days;
}
