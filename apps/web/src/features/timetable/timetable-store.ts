import type { SlotDetails } from '@attendo/core';
import type { SyncRows } from '@attendo/sync';
import { addRow, changeRow, removeRow, restoreRow } from '../../lib/sync/device-rows';
import { followSubjects, ofTerm } from '../../lib/sync/follow-subjects';
import type { DeviceReader } from '../../lib/sync/use-device-data';

// The student's weekly classes on this device (spec 5.4, 6.4): followed as they change, and written
// like every personal change (4.4.4), to the device database first, so it works offline; sync pushes
// it soon after. Loaded in a chunk of its own, after the page.

type SlotRow = SyncRows['timetable_slots'];

/** The term's active subjects, with every class of theirs (Stage 3 clarification a). */
export interface TermSlots {
  subjects: SyncRows['subjects'][];
  slots: SlotRow[];
}

/**
 * Follows the term's classes. Null while this device has none and hasn't finished a first pull, so
 * there may still be some: on a new device, and on one that has just been updated (HOME-U-001).
 */
export const watchTermSlots: DeviceReader<TermSlots | null> = (userId, termId, listener, onError) =>
  followSubjects(
    userId,
    ofTerm(termId),
    'timetable_slots',
    (subjects, slots, pulled) => {
      listener(slots.length > 0 || pulled ? { subjects, slots } : null);
    },
    onError,
  );

function slotColumns({ subjectId, weekday, startsAt, endsAt, room }: SlotDetails) {
  return { subject_id: subjectId, weekday, starts_at: startsAt, ends_at: endsAt, room };
}

/** A new class of the week, as its form checked it (`checkSlot`). */
export function addSlot(userId: string, details: SlotDetails): Promise<SlotRow> {
  return addRow(userId, 'timetable_slots', slotColumns(details));
}

/** Changes a class, all of it: the later of two edits wins. Null when it is gone. */
export function editSlot(
  userId: string,
  id: string,
  details: SlotDetails,
): Promise<SlotRow | null> {
  return changeRow(userId, 'timetable_slots', id, () => slotColumns(details));
}

export function deleteSlot(userId: string, id: string): Promise<unknown> {
  return removeRow(userId, 'timetable_slots', id);
}

/** Brings a deleted class back. */
export function restoreSlot(userId: string, id: string): Promise<SlotRow | null> {
  return restoreRow(userId, 'timetable_slots', id);
}
