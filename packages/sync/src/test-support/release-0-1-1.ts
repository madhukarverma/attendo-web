// What release 0.1.1 does with the device database (packages/sync at tag v0.1.1), cut down to one
// push and one pull. A tab opened before an update keeps running it beside the new version, and a
// rollback brings it back. Not exported from the package.
import { Dexie } from 'dexie';
import type { MetaEntry, OutboxEntry } from '../db';
import { PULL_PAGE_SIZE } from '../pull';
import type { SyncTransport } from '../transport';

const TABLES = ['subjects', 'user_preferences'];

export function openRelease011(name: string): Dexie {
  const db = new Dexie(name);
  db.version(1).stores({
    subjects: 'id, term_id, sync_seq',
    user_preferences: 'id',
    outbox: '++seq, &opId, [table+rowId]',
    outbox_dead: 'seq, &opId',
    meta: 'key',
  });
  return db;
}

/**
 * Push, then pull. An "applied" or "stale" change leaves the outbox; when it was stale, or marked
 * `sent` by an earlier try, 0.1.1 also reads the row, which throws for a table it doesn't know:
 * the change stays and nothing is pulled. A pull skips the rows of such a table and moves the
 * cursor past them.
 */
export async function syncRelease011(db: Dexie, transport: SyncTransport): Promise<void> {
  const outbox = db.table<OutboxEntry, number>('outbox');
  const meta = db.table<MetaEntry, string>('meta');
  const entries = await outbox.orderBy('seq').toArray();
  await outbox.toCollection().modify({ sent: true });
  const results = await transport.push(
    entries.map(({ opId, table, op, row }) => ({ opId, table, op, row })),
  );
  await db.transaction('rw', db.tables, async () => {
    for (const [index, { opId, table, rowId, sent }] of entries.entries()) {
      const status = results[index]?.status;
      if (status === undefined || status === 'rejected') continue;
      await outbox.where('opId').equals(opId).delete();
      if (status === 'stale' || sent === true) await db.table(table).get(rowId);
    }
  });

  const cursor = (await meta.get('cursor'))?.value ?? 0;
  const page = await transport.pull(cursor, PULL_PAGE_SIZE);
  for (const { table, row } of page.rows) {
    if (TABLES.includes(table)) await db.table(table).put(row);
  }
  await meta.put({ key: 'cursor', value: page.maxSeq });
}
