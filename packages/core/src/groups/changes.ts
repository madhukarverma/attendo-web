import { z } from 'zod';
import { isIsoDate, type IsoDate } from '../dates/iso-date';
import { isLocalTime, toMinutes, type LocalTime } from '../dates/local-time';
import type { ChangeKind, DayClass } from '../timetable/types';

/** Class group changes for one date (spec 5.9, GRP-F-011). */
export const CHANGE_KINDS = [
  'cancelled',
  'room_change',
  'time_change',
  'extra_class',
] as const satisfies readonly ChangeKind[];

export const CHANGE_NOTE_MAX = 200;
export const ROOM_MAX = 30;

/** A `group_changes` row (6.3) in camelCase. */
export interface GroupChange {
  id: string;
  date: IsoDate;
  kind: ChangeKind;
  slotId: string | null;
  courseId: string;
  newStartsAt: LocalTime | null;
  newEndsAt: LocalTime | null;
  newRoom: string | null;
  note: string | null;
  /** ISO timestamp; the latest active change for a slot and date wins (decision D4). */
  createdAt: string;
  revokedAt: string | null;
}

const isoDate = z.string().refine(isIsoDate, { error: 'Expected yyyy-MM-dd' });
const localTime = z.string().refine(isLocalTime, { error: 'Expected HH:mm' });
const room = z.string().trim().min(1).max(ROOM_MAX);
const note = z
  .string()
  .trim()
  .max(CHANGE_NOTE_MAX)
  .transform((value) => (value === '' ? null : value))
  .nullable()
  .optional();

const base = { groupId: z.uuid(), date: isoDate, courseId: z.uuid(), note };

function startsBeforeEnds(value: { newStartsAt: LocalTime; newEndsAt: LocalTime }): boolean {
  // A malformed time is already reported by its own field.
  if (!isLocalTime(value.newStartsAt) || !isLocalTime(value.newEndsAt)) return true;
  return toMinutes(value.newStartsAt) < toMinutes(value.newEndsAt);
}
const startBeforeEnd = { error: 'TT-401', path: ['newEndsAt'] };

/**
 * What a class rep submits. Cancelled, room and time changes name a slot; an extra class adds a
 * one-off slot. A time change may also set the room (a class moved to another time and room).
 * Unknown keys are rejected (SEC-S-007). The RPC re-checks all of it in SQL.
 */
export const groupChangeInputSchema = z.discriminatedUnion('kind', [
  z.strictObject({ ...base, kind: z.literal('cancelled'), slotId: z.uuid() }),
  z.strictObject({ ...base, kind: z.literal('room_change'), slotId: z.uuid(), newRoom: room }),
  z
    .strictObject({
      ...base,
      kind: z.literal('time_change'),
      slotId: z.uuid(),
      newStartsAt: localTime,
      newEndsAt: localTime,
      newRoom: room.optional(),
    })
    .refine(startsBeforeEnds, startBeforeEnd),
  z
    .strictObject({
      ...base,
      kind: z.literal('extra_class'),
      newStartsAt: localTime,
      newEndsAt: localTime,
      newRoom: room.optional(),
    })
    .refine(startsBeforeEnds, startBeforeEnd),
]);
export type GroupChangeInput = z.infer<typeof groupChangeInputSchema>;

/**
 * Changes can be posted for today or a later day of the group's term (decision D10). Past days
 * are history: changing them would rewrite what students already marked.
 */
export function checkChangeDate(
  date: IsoDate,
  window: { today: IsoDate; termStartsOn: IsoDate; termEndsOn: IsoDate },
): 'GRP-506' | null {
  if (date < window.today || date < window.termStartsOn || date > window.termEndsOn) {
    return 'GRP-506';
  }
  return null;
}

/**
 * The changes that count on a date: not revoked, and for each slot only the latest one, so a new
 * change replaces the earlier one (decision D4). Extra classes are all kept.
 */
export function activeChangesOn(changes: readonly GroupChange[], date: IsoDate): GroupChange[] {
  const latestBySlot = new Map<string, GroupChange>();
  const extras: GroupChange[] = [];
  for (const change of changes) {
    if (change.date !== date || change.revokedAt !== null) continue;
    if (change.kind === 'extra_class' || change.slotId === null) {
      extras.push(change);
      continue;
    }
    const current = latestBySlot.get(change.slotId);
    if (!current || current.createdAt < change.createdAt) latestBySlot.set(change.slotId, change);
  }
  return [...latestBySlot.values(), ...extras];
}

/**
 * The label a day view shows for a changed class (5.9). The app turns it into the message:
 * "Cancelled", "Room changed to B201", "Moved to 2:00 PM", "Extra class".
 */
export type ChangeLabel =
  | { key: 'cancelled' }
  | { key: 'room_changed'; room: string }
  | { key: 'moved'; startsAt: LocalTime }
  | { key: 'extra_class' };

export function changeLabel(entry: DayClass): ChangeLabel | null {
  switch (entry.change?.kind) {
    case undefined:
      return null;
    case 'cancelled':
      return { key: 'cancelled' };
    case 'room_change':
      return { key: 'room_changed', room: entry.room ?? '' };
    case 'time_change':
      return { key: 'moved', startsAt: entry.startsAt };
    case 'extra_class':
      return { key: 'extra_class' };
  }
}

/**
 * GRP-F-031: a class the rep cancelled shows "Cancelled by your class rep. Mark as no class?".
 * The prompt only offers the mark; nothing is applied until the student taps it (0.4 rule 8).
 * Future days can't be marked yet (ATT-F-012), so the prompt waits for the day itself.
 */
export function showsCancellationPrompt(
  entry: DayClass,
  mark: { status: 'present' | 'absent' | 'cancelled' } | null,
  dates: { date: IsoDate; today: IsoDate },
): boolean {
  return (
    entry.cancelled &&
    entry.change?.kind === 'cancelled' &&
    dates.date <= dates.today &&
    mark?.status !== 'cancelled'
  );
}
