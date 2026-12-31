// The student's own weekly timetable (spec 5.4, TT-F-001). The rules take rows with the fields
// they need, and give the same rows back. A class group's slots come with Stage 4.
import type { Checked, FieldError } from '../checked';
import { isLocalTime, type LocalTime } from '../dates/local';
import { codePointLength } from '../text';
import { cleanText } from '../text/clean';

/** When a class takes place each week. */
export interface SlotTimes {
  /** 1 for Monday to 7 for Sunday. */
  weekday: number;
  startsAt: LocalTime;
  endsAt: LocalTime;
}

/** A class of the week as it is saved (`timetable_slots`, 6.4). */
export interface SlotDetails extends SlotTimes {
  subjectId: string;
  room: string | null;
}

/** `timetable_slots.room` (6.4). */
export const SLOT_ROOM_MAX_LENGTH = 30;

/** A class as its form has it: '' for what is empty. */
export interface SlotInput extends SlotTimes {
  subjectId: string;
  room: string;
}

export type SlotProblem = 'required' | 'too_long' | 'TT-401';

/**
 * TT-F-001: a class needs a subject and two times, the end after the start (TT-401, said at the
 * end); the room may stay empty. One that overlaps another can be saved: see `overlapping`.
 */
export function checkSlot(entry: SlotInput): Checked<SlotDetails, SlotProblem> {
  const { subjectId, weekday, startsAt, endsAt } = entry;
  const room = cleanText(entry.room).trim();
  const errors: FieldError<SlotDetails, SlotProblem>[] = [];
  if (subjectId === '') errors.push({ path: 'subjectId', problem: 'required' });
  if (!isLocalTime(startsAt)) errors.push({ path: 'startsAt', problem: 'required' });
  if (!isLocalTime(endsAt)) errors.push({ path: 'endsAt', problem: 'required' });
  else if (isLocalTime(startsAt) && startsAt >= endsAt) {
    errors.push({ path: 'endsAt', problem: 'TT-401' });
  }
  if (codePointLength(room) > SLOT_ROOM_MAX_LENGTH) {
    errors.push({ path: 'room', problem: 'too_long' });
  }
  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    fields: { subjectId, weekday, startsAt, endsAt, room: room === '' ? null : room },
  };
}

/**
 * The timetable: the slots of these subjects, which are the current term's without the archived
 * ones (Stage 3 clarification a). The others' stay saved, and no screen shows them.
 */
export function slotsOfSubjects<S extends { subjectId: string }>(
  slots: readonly S[],
  subjects: readonly { id: string }[],
): S[] {
  const ids = new Set(subjects.map(({ id }) => id));
  return slots.filter((slot) => ids.has(slot.subjectId));
}

/** By their start, then by their end. */
function byTime(a: SlotTimes, b: SlotTimes): number {
  return a.startsAt.localeCompare(b.startsAt, 'en') || a.endsAt.localeCompare(b.endsAt, 'en');
}

/** 5.4's order of a weekday's slots, for the week's page. `dayPlan` has the classes of a date. */
export function slotsOn<S extends SlotTimes>(slots: readonly S[], weekday: number): S[] {
  return slots.filter((slot) => slot.weekday === weekday).sort(byTime);
}

/** 5.4: on the same weekday, each starts before the other ends. */
function overlaps(a: SlotTimes, b: SlotTimes): boolean {
  return a.weekday === b.weekday && a.startsAt < b.endsAt && b.startsAt < a.endsAt;
}

/**
 * The timetable's classes that a new or changed one overlaps, for the warning "Overlaps with DSA
 * 10:00 AM to 11:00 AM"; none before the form has both of its times. `ownId` is the changed one's,
 * which doesn't overlap itself.
 */
export function overlapping<S extends SlotTimes & { id: string }>(
  slot: SlotTimes,
  timetable: readonly S[],
  ownId: string | null,
): S[] {
  if (!isLocalTime(slot.startsAt) || !isLocalTime(slot.endsAt)) return [];
  return timetable.filter((other) => other.id !== ownId && overlaps(slot, other)).sort(byTime);
}

/** TT-F-001: the days the week shows, from Monday: a weekend day only when it has a class. */
export function weekdaysShown(
  slots: readonly Pick<SlotTimes, 'weekday'>[],
  weekendDays: readonly number[],
): number[] {
  return [1, 2, 3, 4, 5, 6, 7].filter(
    (day) => !weekendDays.includes(day) || slots.some((slot) => slot.weekday === day),
  );
}
