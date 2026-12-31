// A server for tests with the rules of sync_push and sync_pull (supabase/migrations/*_sync.sql and
// *_attendance_marks.sql, *_timetable_calendar.sql): op IDs deduplicated, the 5-minute clock clamp,
// the owner check, last writer wins, soft deletes, partial rows merged into the stored one, D2's
// checks on a mark, TT-401 on a class, CAL-411 on an event, and pages by sync_seq. The real server gets the same changes and must answer the same in
// apps/web/integration/sync-rules.test.ts, the one importer outside this package (ADR-0038).
// It has no terms or courses, so it takes a subject's link to any: a test that needs one refused, as
// sync_push does with another programme's (SEC-S-023), sets `refuse`.
import { addDays, attendanceMarkId, localDate, type Clock } from '@attendo/core';
import { isSyncTable, type SyncRows, type SyncTable } from '../tables';
import { timestampMicros } from '../timestamps';
import {
  TransportError,
  type PullPage,
  type PushOp,
  type PushResult,
  type SyncTransport,
  type TransportCode,
} from '../transport';

type StoredRow = Record<string, unknown> & {
  id: string;
  user_id: string;
  client_updated_at: string;
  deleted_at: string | null;
  sync_seq: number;
};

const FIVE_MINUTES = 5 * 60 * 1000;
/** The college's time zone (institutions.timezone). */
const COLLEGE_ZONE = 'Asia/Kolkata';

// Postgres compares timestamptz to the microsecond; a time that doesn't read sorts first.
function micros(value: string): number {
  return timestampMicros(value) ?? Number.NEGATIVE_INFINITY;
}

export class FakeSyncServer implements SyncTransport {
  readonly tables = new Map<string, Map<string, StoredRow>>();
  readonly appliedOps = new Map<string, string>();
  readonly pushCalls: PushOp[][] = [];
  readonly pullCalls: { sinceSeq: number; limit: number }[] = [];
  /** While set, every call fails with this code, as an unreachable server or expired session. */
  failWith: TransportCode | null = null;
  /** Ops this returns true for are refused, as a check constraint would. */
  refuse: (op: PushOp) => boolean = () => false;
  private seq = 0;

  constructor(
    private readonly userId: string,
    private readonly clock: Clock,
  ) {}

  private table(name: string): Map<string, StoredRow> {
    let rows = this.tables.get(name);
    if (!rows) {
      rows = new Map();
      this.tables.set(name, rows);
    }
    return rows;
  }

  row(table: string, id: string): StoredRow | undefined {
    return this.tables.get(table)?.get(id);
  }

  /** A change written by another device of the same user (or, with `userId`, another user). */
  writeAsServer(
    table: string,
    row: Record<string, unknown> & { id: string },
    userId = this.userId,
  ) {
    const stored = {
      deleted_at: null,
      client_updated_at: this.clock.now().toISOString(),
      ...row,
      user_id: userId,
      sync_seq: ++this.seq,
    } as StoredRow;
    this.table(table).set(row.id, stored);
    return stored;
  }

  /** The code D2 refuses a mark with, or null when it is fine. */
  private refusalOfMark(mark: SyncRows['attendance_marks']): string | null {
    const { id, subject_id, date, status, sessions } = mark;
    if (id !== attendanceMarkId(this.userId, subject_id, date)) return 'SYNC-203';
    if (this.row('subjects', subject_id)?.user_id !== this.userId) return 'SYNC-203';
    if (status === 'cancelled' && sessions !== 1) return 'SYNC-203';
    const lastDate = addDays(localDate(this.clock.now(), COLLEGE_ZONE), 1);
    return mark.deleted_at === null && date > lastDate ? 'ATT-301' : null;
  }

  private refusalOfSlot(slot: SyncRows['timetable_slots']): string | null {
    if (this.row('subjects', slot.subject_id)?.user_id !== this.userId) return 'SYNC-203';
    return slot.starts_at >= slot.ends_at ? 'TT-401' : null;
  }

  /** The code of the rule that refuses a row, as it would be stored; null when it is fine. */
  private refusalOf(table: SyncTable, row: unknown): string | null {
    switch (table) {
      case 'attendance_marks':
        return this.refusalOfMark(row as SyncRows['attendance_marks']);
      case 'timetable_slots':
        return this.refusalOfSlot(row as SyncRows['timetable_slots']);
      case 'personal_events': {
        const { starts_on, ends_on } = row as SyncRows['personal_events'];
        return ends_on < starts_on ? 'CAL-411' : null;
      }
      default:
        return null;
    }
  }

  push(ops: PushOp[]): Promise<PushResult[]> {
    this.pushCalls.push(structuredClone(ops));
    if (this.failWith) return Promise.reject(new TransportError(this.failWith, 'fake failure'));
    if (ops.length > 100) return Promise.reject(new TransportError('SYNC-201', 'too many ops'));
    return Promise.resolve(ops.map((op) => this.apply(op)));
  }

  private apply(op: PushOp): PushResult {
    const rejected: PushResult = { opId: op.opId, status: 'rejected', code: 'SYNC-203' };
    const seenBy = this.appliedOps.get(op.opId);
    if (seenBy !== undefined)
      return seenBy === this.userId ? { opId: op.opId, status: 'applied' } : rejected;
    if (!isSyncTable(op.table) || op.row.user_id !== this.userId || this.refuse(op))
      return rejected;

    const now = this.clock.now();
    let at = op.row.client_updated_at;
    if (Date.parse(at) > now.getTime() + FIVE_MINUTES) at = now.toISOString();

    // 4.4.3: one row per student, under the student's own ID.
    if (op.table === 'user_preferences' && op.row.id !== this.userId) return rejected;

    const rows = this.table(op.table);
    const stored = rows.get(op.row.id);
    if (stored && stored.user_id !== this.userId) return rejected;
    if (stored && micros(at) < micros(stored.client_updated_at)) {
      this.appliedOps.set(op.opId, this.userId);
      return { opId: op.opId, status: 'stale' };
    }

    if (op.op === 'delete') {
      if (stored) {
        rows.set(stored.id, {
          ...stored,
          deleted_at: stored.deleted_at ?? now.toISOString(),
          client_updated_at: at,
          sync_seq: ++this.seq,
        });
      }
    } else {
      const merged = { ...stored, ...structuredClone(op.row) };
      const code = this.refusalOf(op.table, merged);
      if (code !== null) return { opId: op.opId, status: 'rejected', code };
      rows.set(op.row.id, {
        ...merged,
        user_id: this.userId,
        client_updated_at: at,
        deleted_at: op.row.deleted_at === null ? null : (stored?.deleted_at ?? now.toISOString()),
        updated_at: now.toISOString(),
        sync_seq: ++this.seq,
      });
    }
    this.appliedOps.set(op.opId, this.userId);
    return { opId: op.opId, status: 'applied' };
  }

  pull(sinceSeq: number, limit: number): Promise<PullPage> {
    this.pullCalls.push({ sinceSeq, limit });
    if (this.failWith) return Promise.reject(new TransportError(this.failWith, 'fake failure'));
    const rows = [...this.tables.entries()]
      .flatMap(([table, byId]) => [...byId.values()].map((row) => ({ table, row })))
      .filter(({ row }) => row.user_id === this.userId && row.sync_seq > sinceSeq)
      .sort((a, b) => a.row.sync_seq - b.row.sync_seq)
      .slice(0, limit)
      .map(({ table, row }) => ({ table, row: structuredClone(row) }));
    const last = rows[rows.length - 1];
    return Promise.resolve({ rows, maxSeq: last ? last.row.sync_seq : sinceSeq });
  }
}
