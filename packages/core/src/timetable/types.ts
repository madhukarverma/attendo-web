// Timetable shapes (spec 5.4, 5.9). Shared with the class group step (packages/core/src/groups,
// Stage 4) and the class reminders (packages/core/src/notifications, Stage 5): import these
// rather than redefining them.
import type { IsoDate, Weekday } from '../dates/iso-date';
import type { LocalTime } from '../dates/local-time';

export type { IsoDate, LocalTime, Weekday };

/** A personal timetable slot (table `timetable_slots`). `startsAt < endsAt`. */
export interface Slot {
  id: string;
  weekday: Weekday;
  startsAt: LocalTime;
  endsAt: LocalTime;
  subjectId: string;
  room: string | null;
}

/** The times of a slot, enough to sort or compare two slots. */
export type SlotTimes = Pick<Slot, 'weekday' | 'startsAt' | 'endsAt'>;

export type ChangeKind = 'cancelled' | 'room_change' | 'time_change' | 'extra_class';

/** A class group change applied to one class on one date (spec 5.9). */
export interface DayClassChange {
  kind: ChangeKind;
  changeId: string;
  note: string | null;
  /** The slot's original times and room, before the change; null for an extra class. */
  previous: { startsAt: LocalTime; endsAt: LocalTime; room: string | null } | null;
}

/** One class in the effective timetable of a date (spec 5.4). */
export interface DayClass {
  /** The row it came from. Gives the calendar feed UID `<table>-<id>-<date>@attendo`. */
  ref: { table: 'timetable_slots' | 'group_timetable_slots' | 'group_changes'; id: string };
  source: 'personal' | 'group' | 'extra';
  subjectId: string;
  startsAt: LocalTime;
  endsAt: LocalTime;
  room: string | null;
  /** A cancelled class stays in the day view with its label; "next class" and the feed skip it. */
  cancelled: boolean;
  change: DayClassChange | null;
}
