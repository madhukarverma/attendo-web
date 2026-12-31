import type { EventDetails } from '@attendo/core';
import { watchRows, type SyncRows } from '@attendo/sync';
import { followDevice } from '../../lib/sync/device-read';
import { addRow, changeRow, removeRow, restoreRow } from '../../lib/sync/device-rows';
import type { DeviceReader } from '../../lib/sync/use-device-data';

// The student's own events on this device (CAL-F-002, spec 6.4): followed as they change, and
// written like every personal change (4.4.4), to the device database first, so it works offline;
// sync pushes it soon after. Loaded in a chunk of its own, after the page.

export type EventRow = SyncRows['personal_events'];

/**
 * Follows all of them. Null while this device has none and hasn't finished a first pull, so there
 * may still be some (HOME-U-001).
 */
export const watchEvents: DeviceReader<EventRow[] | null> = (userId, _key, listener, onError) =>
  followDevice(
    userId,
    (db) =>
      watchRows(
        db,
        'personal_events',
        'user_id',
        [userId],
        (rows, pulled) => {
          listener(rows.length > 0 || pulled ? rows : null);
        },
        onError,
      ),
    onError,
  );

function eventColumns({ title, kind, startsOn, endsOn, note }: EventDetails) {
  return { title, kind, starts_on: startsOn, ends_on: endsOn, note };
}

/** A new event, as its form checked it (`checkEvent`). */
export function addEvent(userId: string, details: EventDetails): Promise<EventRow> {
  return addRow(userId, 'personal_events', eventColumns(details));
}

/** Changes an event, all of it: the later of two edits wins. Null when it is gone. */
export function editEvent(
  userId: string,
  id: string,
  details: EventDetails,
): Promise<EventRow | null> {
  return changeRow(userId, 'personal_events', id, () => eventColumns(details));
}

export function deleteEvent(userId: string, id: string): Promise<unknown> {
  return removeRow(userId, 'personal_events', id);
}

/** Brings a deleted event back. */
export function restoreEvent(userId: string, id: string): Promise<EventRow | null> {
  return restoreRow(userId, 'personal_events', id);
}
