// The device's database (spec 4.4): one IndexedDB database per signed-in user, through Dexie, with
// the synced tables, the outbox, the dead letters and the pull cursor.
import { Dexie, type EntityTable } from 'dexie';
import type { SubjectRow, UserPreferencesRow } from '@attendo/db';
import { SYNC_TABLES, type SyncRow, type SyncTable } from './tables';

export type OutboxOp = 'upsert' | 'delete';

/** One local change waiting for sync_push (4.4.4). `seq` keeps the order changes were made in. */
export interface OutboxEntry {
  seq?: number;
  opId: string;
  table: SyncTable;
  rowId: string;
  op: OutboxOp;
  row: SyncRow;
  createdAt: string;
  attempts: number;
  /** The code of the last refusal, such as SYNC-203. */
  code?: string;
  /**
   * Sent without a definite answer yet (the answer was lost, or never came). sync_push answers a
   * replayed op "applied" even when it was stale the first time, so push.ts treats "applied" on
   * such an entry as a possible stale one.
   */
  sent?: boolean;
}

/** An entry refused 5 times (4.4.5), kept for the "Retry" action of the SYNC-204 banner. */
export interface DeadEntry extends OutboxEntry {
  seq: number;
  failedAt: string;
}

export interface MetaEntry {
  key: 'cursor';
  value: number;
}

const DATABASE_PREFIX = 'attendo-sync-';

/** The database name for a user, so signing out can remove exactly that user's data (4.4.9). */
export function databaseName(userId: string): string {
  return `${DATABASE_PREFIX}${userId.toLowerCase()}`;
}

export class SyncDatabase extends Dexie {
  subjects!: EntityTable<SubjectRow, 'id'>;
  user_preferences!: EntityTable<UserPreferencesRow, 'id'>;
  outbox!: EntityTable<OutboxEntry, 'seq'>;
  outbox_dead!: EntityTable<DeadEntry, 'seq'>;
  meta!: EntityTable<MetaEntry, 'key'>;

  constructor(name: string) {
    super(name);
    // A new synced table is a new version here. Its upgrade sets the cursor back to 0, so the
    // next pull fetches the rows the server already has for it.
    this.version(1).stores({
      subjects: 'id, term_id, sync_seq',
      user_preferences: 'id',
      outbox: '++seq, &opId, [table+rowId]',
      outbox_dead: 'seq, &opId',
      meta: 'key',
    });
  }
}

/** The Dexie tables of every synced table, for a transaction's scope. */
export function syncedTables(db: SyncDatabase) {
  return SYNC_TABLES.map((table) => db.table(table));
}

export function openSyncDatabase(userId: string): SyncDatabase {
  return new SyncDatabase(databaseName(userId));
}
