// The device's database (spec 4.4): one IndexedDB database per signed-in user, through Dexie, with
// the synced tables, the outbox, the dead letters, the pull cursor and the last copy of shared data.
import { Dexie, type EntityTable } from 'dexie';
import { SYNC_TABLES, type SyncRow, type SyncRows, type SyncTable } from './tables';
import { SYNC_VERSION } from './version';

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
  unanswered?: boolean;
  /**
   * The same, as release 0.1.1 writes it. This version reads it but never sets it: 0.1.1 would
   * stop syncing at a mark that has it, and a rollback can bring 0.1.1 back to this outbox. (It
   * then takes "applied" as it is, even for a change that was stale the first time.)
   */
  sent?: boolean;
}

/** What an entry gets with a definite answer, or a fresh start. */
export const ANSWERED = { unanswered: false, sent: false } as const;

/** An entry refused 5 times (4.4.5), kept for the "Retry" action of the SYNC-204 banner. */
export interface DeadEntry extends OutboxEntry {
  seq: number;
  failedAt: string;
}

export interface MetaEntry {
  key: string;
  value: number;
}

/** Shared data as the app last read it (shared-copy.ts). */
export interface SharedEntry {
  key: string;
  value: unknown;
}

// How far this device has pulled, and whether a first pull has finished (pull.ts). A version that
// knows a new synced table or column starts again at 0, so it gets the rows the server already has.
// A tab still on an older release skips such rows but moves its own cursor past them (release 0.1.1
// keeps it under `cursor`), so sharing one cursor would lose them.
export const CURSOR_KEY = `cursor:${String(SYNC_VERSION)}`;
export const PULLED_KEY = `pulled:${String(SYNC_VERSION)}`;

const DATABASE_PREFIX = 'attendo-sync-';

/** The database name for a user, so signing out can remove exactly that user's data (4.4.9). */
export function databaseName(userId: string): string {
  return `${DATABASE_PREFIX}${userId.toLowerCase()}`;
}

export class SyncDatabase extends Dexie {
  subjects!: EntityTable<SyncRows['subjects'], 'id'>;
  attendance_marks!: EntityTable<SyncRows['attendance_marks'], 'id'>;
  timetable_slots!: EntityTable<SyncRows['timetable_slots'], 'id'>;
  personal_events!: EntityTable<SyncRows['personal_events'], 'id'>;
  user_preferences!: EntityTable<SyncRows['user_preferences'], 'id'>;
  outbox!: EntityTable<OutboxEntry, 'seq'>;
  outbox_dead!: EntityTable<DeadEntry, 'seq'>;
  meta!: EntityTable<MetaEntry, 'key'>;
  shared!: EntityTable<SharedEntry, 'key'>;

  constructor(name: string) {
    super(name);
    // A new table is a new version here; a synced one is also a new SYNC_VERSION. Versions only add:
    // Dexie lets a tab of an older release go on using the upgraded database.
    this.version(1).stores({
      subjects: 'id, term_id, sync_seq',
      user_preferences: 'id',
      outbox: '++seq, &opId, [table+rowId]',
      outbox_dead: 'seq, &opId',
      meta: 'key',
    });
    this.version(2).stores({
      attendance_marks: 'id, date, subject_id',
      outbox_dead: 'seq, &opId, [table+rowId]',
    });
    this.version(3).stores({ shared: 'key' });
    this.version(4).stores({
      timetable_slots: 'id, subject_id',
      personal_events: 'id, user_id',
    });
    // Another tab deletes the database: the student signed out (4.4.9). This connection closes for
    // good; Dexie's own answer would let the next read or write make the database again. (Dexie
    // calls the newest listener first, and `false` ends it there.)
    this.on('versionchange', (event) => {
      if (event.newVersion !== null && event.newVersion > 0) return true;
      this.close();
      return false;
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
