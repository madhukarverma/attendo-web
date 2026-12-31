// What releases 0.1.1 and 0.2.0 do with the device database (packages/sync at their tags), cut down
// to one push and one pull. A tab opened before an update keeps running its release beside the new
// version, and a rollback brings it back. Not exported from the package, but for the integration
// tests (as old-releases), which run 0.2.0 against the real server.
import { Dexie } from 'dexie';
import type { MetaEntry, OutboxEntry } from '../db';
import { PULL_PAGE_SIZE } from '../pull';
import type { SyncTransport } from '../transport';

interface Release {
  /** The synced tables it knows. */
  tables: readonly string[];
  /** The name of its cursor in `meta`. */
  cursor: string;
  /** What it marks a change with before it sends it, and reads again after the answer. */
  sentMark: 'sent' | 'unanswered';
  /** What it does when the server may have kept another version of the change's row. */
  refetch: (db: Dexie, change: OutboxEntry) => Promise<unknown>;
}

const RELEASE_011: Release = {
  tables: ['subjects', 'user_preferences'],
  cursor: 'cursor',
  sentMark: 'sent',
  // Throws for a table it doesn't know: the change stays, and nothing is pulled.
  refetch: (db, { table, rowId }) => db.table(table).get(rowId),
};

const RELEASE_020: Release = {
  tables: ['subjects', 'attendance_marks', 'user_preferences'],
  cursor: 'cursor:2',
  sentMark: 'unanswered',
  // It has the release that knows the table pull again from the start, or does so itself.
  refetch: (db, { table }) =>
    db
      .table('meta')
      .where('key')
      .startsWith('cursor')
      .and(({ key }) => (key === 'cursor:2') === RELEASE_020.tables.includes(table))
      .delete(),
};

function open(name: string, versions: Record<string, string>[]): Dexie {
  const db = new Dexie(name);
  versions.forEach((stores, index) => db.version(index + 1).stores(stores));
  return db;
}

const STORES_011 = {
  subjects: 'id, term_id, sync_seq',
  user_preferences: 'id',
  outbox: '++seq, &opId, [table+rowId]',
  outbox_dead: 'seq, &opId',
  meta: 'key',
};

export const openRelease011 = (name: string) => open(name, [STORES_011]);

export const openRelease020 = (name: string) =>
  open(name, [
    STORES_011,
    {
      attendance_marks: 'id, date, subject_id',
      outbox_dead: 'seq, &opId, [table+rowId]',
    },
    { shared: 'key' },
  ]);

/**
 * Push, then pull. An "applied" or "stale" change leaves the outbox; when it was stale, or marked
 * by an earlier try, the server may have another version of its row (`refetch`). A pull skips the
 * rows of a table the release doesn't know, and moves its cursor past them.
 */
async function syncAs(release: Release, db: Dexie, transport: SyncTransport): Promise<void> {
  const outbox = db.table<OutboxEntry, number>('outbox');
  const meta = db.table<MetaEntry, string>('meta');
  const entries = await outbox.orderBy('seq').toArray();
  await outbox.toCollection().modify({ [release.sentMark]: true });
  const results = await transport.push(
    entries.map(({ opId, table, op, row }) => ({ opId, table, op, row })),
  );
  await db.transaction('rw', db.tables, async () => {
    for (const [index, entry] of entries.entries()) {
      const status = results[index]?.status;
      if (status === undefined || status === 'rejected') continue;
      await outbox.where('opId').equals(entry.opId).delete();
      if (status === 'stale' || entry[release.sentMark] === true) await release.refetch(db, entry);
    }
  });

  const cursor = (await meta.get(release.cursor))?.value ?? 0;
  const page = await transport.pull(cursor, PULL_PAGE_SIZE);
  for (const { table, row } of page.rows) {
    if (release.tables.includes(table)) await db.table(table).put(row);
  }
  await meta.put({ key: release.cursor, value: page.maxSeq });
}

export const syncRelease011 = (db: Dexie, transport: SyncTransport) =>
  syncAs(RELEASE_011, db, transport);

export const syncRelease020 = (db: Dexie, transport: SyncTransport) =>
  syncAs(RELEASE_020, db, transport);
