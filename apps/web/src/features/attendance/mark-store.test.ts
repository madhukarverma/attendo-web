import 'fake-indexeddb/auto';
import { attendanceMarkId, systemClock, type Mark } from '@attendo/core';
import {
  createSyncEngine,
  openSyncDatabase,
  type SyncDatabase,
  type SyncRows,
} from '@attendo/sync';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { subjectRow } from '../../test/subject-row';
import type { TermMarks } from './term-marks';

// Spec 5.1, 6.4 and 8.4: marks on this device, with the real database and engine: followed as they
// change, and written as each press made them.

vi.mock('../../lib/sync/own-session', () => ({ holdsSession: () => true }));
vi.mock('../../lib/supabase/browser', () => ({ createSupabaseBrowserClient: () => ({}) }));

const { saveMark, watchSubjectMarks, watchTermMarks } = await import('./mark-store');

const USER = '0194f3a2-7c1e-7d3b-9a4f-0000000000aa';
const TERM = '0194f3a2-7c1e-7d3b-9a4f-000000000020';
const DSA = '0194f3a2-7c1e-7d3b-9a4f-0000000000c1';
const OS = '0194f3a2-7c1e-7d3b-9a4f-0000000000c2';
const TODAY = '2026-09-15';
const timezone = 'Asia/Kolkata';

const present: Mark = { status: 'present', sessions: 1 };
const twice: Mark = { status: 'absent', sessions: 2 };

let db: SyncDatabase;
const stops: (() => void)[] = [];

function subject(id: string, change: Partial<SyncRows['subjects']> = {}): SyncRows['subjects'] {
  return subjectRow(id, 'Data Structures', { user_id: USER, term_id: TERM, ...change });
}

/** Follows the term, or one subject, as a screen does: each value in turn. */
function follow(watch = watchTermMarks, id = TERM) {
  const seen: (TermMarks | null)[] = [];
  const onError = vi.fn();
  stops.push(watch(USER, id, (value) => seen.push(value), onError));
  return { seen, onError, latest: () => seen.at(-1) };
}

const pulled = (table: string, rows: object[]) => rows.map((row) => ({ table, row: { ...row } }));

/** A pull that finds these on the server, a first one if it is the first. */
async function pull(
  subjects: SyncRows['subjects'][] = [],
  marks: SyncRows['attendance_marks'][] = [],
): Promise<void> {
  const engine = createSyncEngine({
    db,
    transport: {
      push: () => Promise.resolve([]),
      pull: () => {
        const rows = [...pulled('subjects', subjects), ...pulled('attendance_marks', marks)];
        return Promise.resolve({ rows, maxSeq: rows.length });
      },
    },
    clock: systemClock,
    environment: { isOnline: () => true, isVisible: () => true, on: () => () => undefined },
  });
  await engine.sync();
  engine.stop();
}

const stored = (subjectId: string, date = TODAY) =>
  db.attendance_marks.get(attendanceMarkId(USER, subjectId, date));

beforeEach(async () => {
  // IndexedDB runs on setImmediate, which stays real.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-09-15T09:00:00+05:30'));
  db = openSyncDatabase(USER);
  await db.subjects.bulkAdd([subject(DSA), subject(OS)]);
});
afterEach(async () => {
  for (const stop of stops.splice(0)) stop();
  vi.useRealTimers();
  await db.delete();
});

describe('8.4 following the term on this device', () => {
  it('8.4 gives the active subjects with their marks, and each change to them', async () => {
    await db.subjects.bulkAdd([
      subject('0194f3a2-7c1e-7d3b-9a4f-0000000000c3', { archived_at: '2026-09-01T00:00:00.000Z' }),
      subject('0194f3a2-7c1e-7d3b-9a4f-0000000000c4', { deleted_at: '2026-09-01T00:00:00.000Z' }),
      subject('0194f3a2-7c1e-7d3b-9a4f-0000000000c5', {
        term_id: '0194f3a2-7c1e-7d3b-9a4f-000000000021',
      }),
    ]);
    const { seen, latest, onError } = follow();
    await vi.waitFor(() => {
      expect(latest()).toMatchObject({ subjects: [{ id: DSA }, { id: OS }], marks: [] });
    });
    expect(latest()?.subjects).toHaveLength(2);

    await saveMark(USER, { subjectId: DSA, date: TODAY, timezone }, present);
    await vi.waitFor(() => {
      expect(latest()?.marks).toMatchObject([
        { subject_id: DSA, date: TODAY, status: 'present', sessions: 1 },
      ]);
    });
    await saveMark(USER, { subjectId: DSA, date: TODAY, timezone }, null);
    await vi.waitFor(() => {
      expect(latest()?.marks).toEqual([]);
    });

    await db.subjects.update(OS, { archived_at: '2026-09-15T03:30:00.000Z' });
    await vi.waitFor(() => {
      expect(latest()?.subjects).toMatchObject([{ id: DSA }]);
    });
    // What it followed with OS among them tells nothing more.
    const before = seen.length;
    await saveMark(USER, { subjectId: DSA, date: TODAY, timezone }, present);
    await vi.waitFor(() => {
      expect(latest()?.marks).toHaveLength(1);
    });
    expect(seen.slice(before).map((value) => value?.subjects.length)).toEqual([1]);
    expect(onError).not.toHaveBeenCalled();
  });

  it("HOME-U-001 without a subject, isn't sure there is none before a first pull has finished", async () => {
    await db.subjects.clear();
    const { seen, latest } = follow();
    await vi.waitFor(() => {
      expect(seen).toEqual([null]);
    });
    await pull();
    await vi.waitFor(() => {
      expect(latest()).toEqual({ subjects: [], marks: [] });
    });
  });

  it('HOME-U-001 on a new device shows what the first pull brings, and never "none" before it', async () => {
    await db.subjects.clear();
    const { seen, onError } = follow();
    await vi.waitFor(() => {
      expect(seen).toEqual([null]);
    });
    const at = '2026-09-15T03:00:00.000Z';
    const mark = {
      id: attendanceMarkId(USER, DSA, TODAY),
      user_id: USER,
      subject_id: DSA,
      date: TODAY,
      ...twice,
      deleted_at: null,
      client_updated_at: at,
    };
    await pull([subject(DSA), subject(OS)], [mark]);
    await vi.waitFor(() => {
      expect(seen).toHaveLength(2);
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(seen).toMatchObject([null, { subjects: [{ id: DSA }, { id: OS }], marks: [twice] }]);
    expect(onError).not.toHaveBeenCalled();
  });

  it('tells nothing more once stopped', async () => {
    const { seen } = follow();
    await vi.waitFor(() => {
      expect(seen).toHaveLength(1);
    });
    for (const stop of stops.splice(0)) stop();
    await saveMark(USER, { subjectId: DSA, date: TODAY, timezone }, present);
    await new Promise((resolve) => setImmediate(resolve));
    expect(seen).toHaveLength(1);
  });
});

describe('8.4 following one subject on this device', () => {
  it('8.4 ATT-302 gives it with its own marks, and each change to them, archived too', async () => {
    const { latest, onError } = follow(watchSubjectMarks, DSA);
    await vi.waitFor(() => {
      expect(latest()).toMatchObject({ subjects: [{ id: DSA }], marks: [] });
    });
    await saveMark(USER, { subjectId: OS, date: TODAY, timezone }, present);
    await saveMark(USER, { subjectId: DSA, date: TODAY, timezone }, twice);
    await vi.waitFor(() => {
      expect(latest()?.marks).toMatchObject([{ subject_id: DSA, date: TODAY, status: 'absent' }]);
    });

    const archived_at = '2026-09-15T03:30:00.000Z';
    await db.subjects.update(DSA, { archived_at, name: 'DSA' });
    await vi.waitFor(() => {
      expect(latest()?.subjects).toMatchObject([{ id: DSA, name: 'DSA', archived_at }]);
    });
    await vi.waitFor(() => {
      expect(latest()?.marks).toHaveLength(1);
    });
    expect(onError).not.toHaveBeenCalled();
  });

  it("HOME-U-001 one that isn't here may still come, until a first pull has finished", async () => {
    const MATHS = '0194f3a2-7c1e-7d3b-9a4f-0000000000c9';
    const maths = follow(watchSubjectMarks, MATHS);
    await db.subjects.update(OS, { deleted_at: '2026-09-15T03:30:00.000Z' });
    const deleted = follow(watchSubjectMarks, OS);
    await vi.waitFor(() => {
      expect([maths.seen, deleted.seen]).toEqual([[null], [null]]);
    });
    await pull();
    await vi.waitFor(() => {
      expect(maths.latest()).toEqual({ subjects: [], marks: [] });
      expect(deleted.latest()).toEqual({ subjects: [], marks: [] });
    });
    // Made on another device since.
    await pull([subject(MATHS)]);
    await vi.waitFor(() => {
      expect(maths.latest()).toMatchObject({ subjects: [{ id: MATHS }], marks: [] });
    });
  });
});

describe('5.1 marking a day', () => {
  const target = { subjectId: DSA, date: TODAY, timezone };

  it('ATT-F-010 ATT-F-011 sets, changes, doubles and clears the mark, and queues each for the server', async () => {
    expect(await saveMark(USER, target, present)).toBeNull();
    expect(await stored(DSA)).toMatchObject({
      user_id: USER,
      subject_id: DSA,
      date: TODAY,
      status: 'present',
      sessions: 1,
      deleted_at: null,
    });
    await saveMark(USER, target, twice);
    expect(await stored(DSA)).toMatchObject({ status: 'absent', sessions: 2 });
    await saveMark(USER, target, null);
    expect((await stored(DSA))?.deleted_at).not.toBeNull();
    // Marked again after a clear, it is in the one row that the day has.
    await saveMark(USER, target, present);
    expect(await stored(DSA)).toMatchObject({ status: 'present', deleted_at: null });
    expect(await db.attendance_marks.count()).toBe(1);
    const queued = await db.outbox.toArray();
    expect(queued.map(({ op }) => op)).toEqual(['upsert', 'upsert', 'delete', 'upsert']);
  });

  it('0.4 writes what the student saw at the press, whatever has come from another device since', async () => {
    const pulled = async (mark: Mark) => {
      await db.attendance_marks.put({
        ...mark,
        id: attendanceMarkId(USER, DSA, TODAY),
        user_id: USER,
        subject_id: DSA,
        date: TODAY,
        deleted_at: null,
        client_updated_at: '2026-09-15T03:29:59.000Z',
      });
    };
    // The card still had no mark: "Present" means present, never the clearing of that one.
    await pulled(present);
    await saveMark(USER, target, present);
    expect(await stored(DSA)).toMatchObject({ ...present, deleted_at: null });
    await pulled(twice);
    await saveMark(USER, target, null);
    expect((await stored(DSA))?.deleted_at).not.toBeNull();
  });

  it('sends nothing when there is no mark to clear', async () => {
    expect(await saveMark(USER, target, null)).toBeNull();
    expect(await db.outbox.count()).toBe(0);
  });

  it('PERF-N-004 saves quick presses in their order', async () => {
    await Promise.all([
      saveMark(USER, target, present),
      saveMark(USER, target, null),
      saveMark(USER, target, twice),
    ]);
    expect(await stored(DSA)).toMatchObject({ ...twice, deleted_at: null });
  });

  it("ATT-301 refuses a day that hasn't come at the college, and writes nothing", async () => {
    const tomorrow = { ...target, date: '2026-09-16' };
    expect(await saveMark(USER, tomorrow, present)).toBe('ATT-301');
    // 18:30 UTC on the 15th is midnight in India: the 16th has come there, and only there.
    vi.setSystemTime(new Date('2026-09-15T18:30:00Z'));
    expect(await saveMark(USER, { ...tomorrow, timezone: 'UTC' }, present)).toBe('ATT-301');
    expect(await db.outbox.count()).toBe(0);
    expect(await saveMark(USER, tomorrow, present)).toBeNull();
    expect(await stored(DSA, '2026-09-16')).toMatchObject(present);
  });

  it('ATT-302 refuses a subject archived or deleted meanwhile, and writes nothing', async () => {
    const at = '2026-09-15T03:30:00.000Z';
    await db.subjects.update(DSA, { archived_at: at });
    expect(await saveMark(USER, target, present)).toBe('ATT-302');
    await db.subjects.update(DSA, { archived_at: null, deleted_at: at });
    expect(await saveMark(USER, target, present)).toBe('ATT-302');
    await db.subjects.delete(DSA);
    expect(await saveMark(USER, target, present)).toBe('ATT-302');
    expect(await db.outbox.count()).toBe(0);
  });
});
