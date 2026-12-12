// The outbox (spec 4.4.4 and 4.4.5): local changes in the order they were made, until the server
// has them.
import type { DeadEntry, OutboxEntry, SyncDatabase } from './db';

/** Up to `limit` entries, oldest first, after the entry `afterSeq` (4.4.5 step 1). */
export async function nextBatch(
  db: SyncDatabase,
  limit: number,
  afterSeq = 0,
): Promise<(OutboxEntry & { seq: number })[]> {
  const entries = await db.outbox.where('seq').above(afterSeq).limit(limit).toArray();
  return entries.filter((entry): entry is OutboxEntry & { seq: number } => entry.seq !== undefined);
}

export interface OutboxCounts {
  pending: number;
  dead: number;
}

export async function outboxCounts(db: SyncDatabase): Promise<OutboxCounts> {
  const [pending, dead] = await Promise.all([db.outbox.count(), db.outbox_dead.count()]);
  return { pending, dead };
}

/** The newest pending `client_updated_at` for a row, in epoch milliseconds, or null. */
export async function newestPendingChange(
  db: SyncDatabase,
  table: OutboxEntry['table'],
  rowId: string,
): Promise<number | null> {
  const entries = await db.outbox.where('[table+rowId]').equals([table, rowId]).toArray();
  let newest: number | null = null;
  for (const entry of entries) {
    const at = Date.parse(entry.row.client_updated_at);
    if (newest === null || at > newest) newest = at;
  }
  return newest;
}

/** "Retry" on the SYNC-204 banner: dead entries go back to the outbox with a fresh count. */
export async function retryDeadEntries(db: SyncDatabase): Promise<number> {
  return db.transaction('rw', db.outbox, db.outbox_dead, async () => {
    const dead: DeadEntry[] = await db.outbox_dead.orderBy('seq').toArray();
    for (const { failedAt: _failedAt, code: _code, ...entry } of dead) {
      await db.outbox.add({ ...entry, attempts: 0 });
    }
    await db.outbox_dead.clear();
    return dead.length;
  });
}
