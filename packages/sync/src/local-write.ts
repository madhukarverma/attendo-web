// Local writes (spec 4.4.4): validate, write the row with the device's time, and queue the change,
// in one Dexie transaction. The UI reads Dexie, so it shows the change at once; the engine pushes
// it 2 seconds later.
import { newId, type Clock } from '@attendo/core';
import type { OutboxOp, SyncDatabase } from './db';
import { ROW_SCHEMAS, type SyncRows, type SyncTable } from './tables';

/** A row as a screen hands it over: the device sets the time itself. */
export type RowInput<T extends SyncTable> = Omit<SyncRows[T], 'client_updated_at'>;

async function write<T extends SyncTable>(
  db: SyncDatabase,
  table: T,
  row: SyncRows[T],
  op: OutboxOp,
  clock: Clock,
): Promise<SyncRows[T]> {
  // Throws a ZodError on a value the database would refuse (SEC-S-007); nothing is written then.
  const parsed = ROW_SCHEMAS[table].parse(row) as SyncRows[T];
  await db.transaction('rw', db.table(table), db.outbox, async () => {
    await db.table(table).put(parsed);
    await db.outbox.add({
      opId: newId(clock),
      table,
      rowId: parsed.id,
      op,
      row: parsed,
      createdAt: clock.now().toISOString(),
      attempts: 0,
    });
  });
  return parsed;
}

/** Saves a new or changed row (4.4.4). */
export function saveRow<T extends SyncTable>(
  db: SyncDatabase,
  table: T,
  row: RowInput<T>,
  clock: Clock,
): Promise<SyncRows[T]> {
  const stamped = { ...row, client_updated_at: clock.now().toISOString() } as SyncRows[T];
  return write(db, table, stamped, 'upsert', clock);
}

/**
 * Deletes a row softly (4.4.2): it stays in Dexie with `deleted_at` set, so screens hide it and
 * the delete syncs. Returns null when the device has no such row.
 */
export async function deleteRow<T extends SyncTable>(
  db: SyncDatabase,
  table: T,
  id: string,
  clock: Clock,
): Promise<SyncRows[T] | null> {
  const stored = (await db.table(table).get(id)) as SyncRows[T] | undefined;
  if (!stored) return null;
  const now = clock.now().toISOString();
  return write(db, table, { ...stored, deleted_at: now, client_updated_at: now }, 'delete', clock);
}
