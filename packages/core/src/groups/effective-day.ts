import { isoWeekday, type IsoDate, type Weekday } from '../dates/iso-date';
import { toMinutes, type LocalTime } from '../dates/local-time';
import { compareByTime, personalDay } from '../timetable/slots';
import type { DayClass, DayClassChange, Slot } from '../timetable/types';
import { activeChangesOn, type GroupChange } from './changes';

/** A `group_timetable_slots` row (6.3) in camelCase. */
export interface GroupSlot {
  id: string;
  courseId: string;
  weekday: Weekday;
  startsAt: LocalTime;
  endsAt: LocalTime;
  room: string | null;
  validFrom: IsoDate;
  validTo: IsoDate | null;
}

/** A group the student follows (TT-F-002): active membership, group not archived. */
export interface FollowedGroup {
  slots: readonly GroupSlot[];
  changes: readonly GroupChange[];
}

export interface EffectiveDayInput {
  date: IsoDate;
  /** From the calendar rules (5.5). Regular classes don't run on other days; extra classes do. */
  isClassDay: boolean;
  personalSlots: readonly Slot[];
  followedGroups: readonly FollowedGroup[];
  /** The student's active subjects linked to a course. Group classes of other courses are skipped. */
  subjectIdByCourseId: ReadonlyMap<string, string>;
}

/** A group slot runs on a date when the weekday matches and the date is in its validity range. */
export function slotRunsOn(slot: GroupSlot, date: IsoDate): boolean {
  return (
    slot.weekday === isoWeekday(date) &&
    slot.validFrom <= date &&
    (slot.validTo === null || date <= slot.validTo)
  );
}

/**
 * GRP-507: a slot change must name a slot of the same course that runs on that date. The RPC
 * repeats this check in SQL.
 */
export function checkChangeSlot(
  change: { date: IsoDate; courseId: string },
  slot: GroupSlot,
): 'GRP-507' | null {
  return slot.courseId === change.courseId && slotRunsOn(slot, change.date) ? null : 'GRP-507';
}

function applyChange(entry: DayClass, change: GroupChange): void {
  const previous = { startsAt: entry.startsAt, endsAt: entry.endsAt, room: entry.room };
  const annotation: DayClassChange = {
    kind: change.kind,
    changeId: change.id,
    note: change.note,
    previous: change.kind === 'cancelled' ? null : previous,
  };
  if (change.kind === 'cancelled') entry.cancelled = true;
  if (change.kind === 'room_change' && change.newRoom !== null) entry.room = change.newRoom;
  if (change.kind === 'time_change' && change.newStartsAt !== null && change.newEndsAt !== null) {
    entry.startsAt = change.newStartsAt;
    entry.endsAt = change.newEndsAt;
    entry.room = change.newRoom ?? entry.room;
  }
  entry.change = annotation;
}

/** Two classes on the same day overlap when each starts before the other ends (5.4). */
function timesOverlap(
  a: { startsAt: LocalTime; endsAt: LocalTime },
  b: { startsAt: LocalTime; endsAt: LocalTime },
): boolean {
  return toMinutes(a.startsAt) < toMinutes(b.endsAt) && toMinutes(b.startsAt) < toMinutes(a.endsAt);
}

function byTime(a: DayClass, b: DayClass): number {
  return compareByTime(a, b) || a.ref.id.localeCompare(b.ref.id);
}

/**
 * The effective timetable for one date (5.4 step 2, 5.9):
 * 1. the student's personal slots;
 * 2. for each followed group, its slots that run that day, for courses the student takes;
 * 3. a personal slot of the same subject whose time overlaps a group slot overrides it (D9), and
 *    the group's change for that slot then applies to the personal slot, because it's the same
 *    class;
 * 4. each slot's latest active change (D4), and every extra class, even on a non-class day.
 *
 * Cancelled classes stay in the list with `cancelled: true` so the day view can show the label
 * and the GRP-F-031 prompt. Sorted by start, then end (5.4 on(date)).
 */
export function effectiveDay(input: EffectiveDayInput): DayClass[] {
  const { date, isClassDay, subjectIdByCourseId } = input;
  const personal: DayClass[] = isClassDay ? personalDay(input.personalSlots, date) : [];
  const entries = [...personal];

  for (const group of input.followedGroups) {
    const entryBySlotId = new Map<string, DayClass>();
    if (isClassDay) {
      for (const slot of group.slots) {
        const subjectId = subjectIdByCourseId.get(slot.courseId);
        if (subjectId === undefined || !slotRunsOn(slot, date)) continue;
        const override = personal.find(
          (entry) => entry.subjectId === subjectId && timesOverlap(entry, slot),
        );
        if (override) {
          entryBySlotId.set(slot.id, override);
          continue;
        }
        const entry: DayClass = {
          ref: { table: 'group_timetable_slots', id: slot.id },
          source: 'group',
          subjectId,
          startsAt: slot.startsAt,
          endsAt: slot.endsAt,
          room: slot.room,
          cancelled: false,
          change: null,
        };
        entryBySlotId.set(slot.id, entry);
        entries.push(entry);
      }
    }

    for (const change of activeChangesOn(group.changes, date)) {
      if (change.kind !== 'extra_class') {
        const target = change.slotId === null ? undefined : entryBySlotId.get(change.slotId);
        if (target) applyChange(target, change);
        continue;
      }
      const subjectId = subjectIdByCourseId.get(change.courseId);
      if (subjectId === undefined || change.newStartsAt === null || change.newEndsAt === null) {
        continue;
      }
      entries.push({
        ref: { table: 'group_changes', id: change.id },
        source: 'extra',
        subjectId,
        startsAt: change.newStartsAt,
        endsAt: change.newEndsAt,
        room: change.newRoom,
        cancelled: false,
        change: { kind: 'extra_class', changeId: change.id, note: change.note, previous: null },
      });
    }
  }

  return entries.sort(byTime);
}
