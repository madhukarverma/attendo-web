import { newId, systemClock } from '@attendo/core';
import type { RowInput, SyncRows } from '@attendo/sync';
import { writeOnDevice } from './device-write';

// One row of the student's own, added, changed or taken away on this device (spec 4.4.4): what the
// screens' stores have in common. Loaded with them, after the page.

/** The tables whose rows a student makes one by one, each with an ID of its own (4.4.3). */
type OwnTable = 'subjects' | 'timetable_slots' | 'personal_events';

/** What a form decides: the row's columns, without those that every synced row has (4.4.2). */
type OwnColumns<T extends OwnTable> = Omit<
  SyncRows[T],
  'id' | 'user_id' | 'client_updated_at' | 'deleted_at' | 'updated_at' | 'sync_seq' | 'created_at'
>;

/** Saves a new row. */
export function addRow<T extends OwnTable>(
  userId: string,
  table: T,
  columns: OwnColumns<T>,
): Promise<SyncRows[T]> {
  const row = { id: newId(systemClock), user_id: userId, deleted_at: null, ...columns };
  return writeOnDevice(userId, ({ engine }) => engine.save(table, row as unknown as RowInput<T>));
}

/**
 * Changes a row as it is stored now (a pull may have changed other fields since the screen showed
 * it). Null when it is gone: another device deleted it.
 */
export function changeRow<T extends OwnTable>(
  userId: string,
  table: T,
  id: string,
  update: (stored: SyncRows[T]) => Partial<SyncRows[T]>,
): Promise<SyncRows[T] | null> {
  return writeOnDevice(userId, async ({ db, engine }) => {
    const stored = (await db.table(table).get(id)) as SyncRows[T] | undefined;
    if (stored === undefined || stored.deleted_at !== null) return null;
    return engine.save(table, { ...stored, ...update(stored) });
  });
}

/** Takes a row away, here and, once synced, on the student's other devices. */
export function removeRow(userId: string, table: OwnTable, id: string): Promise<unknown> {
  return writeOnDevice(userId, ({ engine }) => engine.remove(table, id));
}

/**
 * Brings a row back that was taken away, for "Undo": the same one, as it was then, so asking twice
 * doesn't make two. Null when this device no longer has it.
 */
export function restoreRow<T extends OwnTable>(
  userId: string,
  table: T,
  id: string,
): Promise<SyncRows[T] | null> {
  return writeOnDevice(userId, async ({ db, engine }) => {
    const stored = (await db.table(table).get(id)) as SyncRows[T] | undefined;
    if (stored === undefined) return null;
    return stored.deleted_at === null
      ? stored
      : engine.save(table, { ...stored, deleted_at: null });
  });
}
