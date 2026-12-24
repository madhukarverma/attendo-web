// Pull (spec 4.4.6): fetch the caller's rows changed since the cursor, 500 at a time, and store
// them, unless a pending local change of the same row is newer.
import { CURSOR_KEY, PULLED_KEY, syncedTables, type SyncDatabase } from './db';
import { newestPendingChange } from './outbox';
import { isSyncTable, ROW_SCHEMAS, type SyncRow, type SyncTable } from './tables';
import { timestampMicros } from './timestamps';
import type { SyncTransport } from './transport';

export const PULL_PAGE_SIZE = 500;

export interface PullSummary {
  /** Rows written to the device. */
  stored: number;
  /** Rows passed over because a pending local change of the same row is newer. */
  kept: number;
}

// The server checked these rows when they were written, so a pulled row isn't checked again.
// Only what the engine itself relies on is checked here.
function looksLikeRow(row: Record<string, unknown>): row is Record<string, unknown> & SyncRow {
  return (
    typeof row.id === 'string' &&
    typeof row.user_id === 'string' &&
    typeof row.client_updated_at === 'string'
  );
}

const KNOWN_COLUMNS = Object.fromEntries(
  Object.entries(ROW_SCHEMAS).map(([table, schema]) => [table, Object.keys(schema.shape)]),
) as Record<SyncTable, string[]>;

// A column a newer migration added (15.4's expand step) is left out, so this version's strict
// schemas still pass when a screen saves the row again. The server keeps that column's value,
// because keys a pushed row leaves out keep their stored value.
function knownColumns(table: SyncTable, row: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    KNOWN_COLUMNS[table].filter((key) => key in row).map((key) => [key, row[key]]),
  );
}

export async function readCursor(db: SyncDatabase): Promise<number> {
  return (await db.meta.get(CURSOR_KEY))?.value ?? 0;
}

export async function writeCursor(db: SyncDatabase, value: number): Promise<void> {
  await db.meta.put({ key: CURSOR_KEY, value });
}

/**
 * Whether a first pull has finished on this device (HOME-U-001). Until then an empty list means
 * "not fetched yet", not "none".
 */
export async function hasPulled(db: SyncDatabase): Promise<boolean> {
  return (await db.meta.get(PULLED_KEY)) !== undefined;
}

export async function pullChanges(
  db: SyncDatabase,
  transport: SyncTransport,
): Promise<PullSummary> {
  const summary: PullSummary = { stored: 0, kept: 0 };
  let cursor = await readCursor(db);
  for (;;) {
    // Throws a TransportError when the server can't be reached: the cursor stays where it was.
    const page = await transport.pull(cursor, PULL_PAGE_SIZE);
    const last = page.rows.length < PULL_PAGE_SIZE || page.maxSeq <= cursor;

    await db.transaction('rw', [...syncedTables(db), db.outbox, db.meta], async () => {
      for (const { table, row } of page.rows) {
        // A table a newer version of the app syncs: skipped here (that version has a cursor of
        // its own, db.ts).
        if (!isSyncTable(table) || !looksLikeRow(row)) continue;
        const pending = await newestPendingChange(db, table, row.id);
        // A server time that doesn't read can't be compared: the local change is kept, and its
        // push settles which version wins.
        const serverAt = timestampMicros(row.client_updated_at);
        if (pending !== null && (serverAt === null || pending > serverAt)) {
          summary.kept += 1;
          continue;
        }
        await db.table(table).put(knownColumns(table, row));
        summary.stored += 1;
      }
      // The cursor only moves forward, and only with the rows it covers.
      if (page.maxSeq > cursor) await writeCursor(db, page.maxSeq);
      if (last && !(await hasPulled(db))) await db.meta.put({ key: PULLED_KEY, value: 1 });
    });

    if (last) break;
    cursor = page.maxSeq;
  }
  return summary;
}
