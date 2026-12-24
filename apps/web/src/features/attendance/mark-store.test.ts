import 'fake-indexeddb/auto';
import { attendanceMarkId, systemClock, tapStatus, toggleDouble, type Mark } from '@attendo/core';
import {
  createSyncEngine,
  openSyncDatabase,
  type SyncDatabase,
  type SyncRows,
} from '@attendo/sync';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TermMarks } from './term-marks';

// Spec 5.1, 6.4 and 8.4: marks on this device, with the real database and engine: followed as they
// change, and changed by the marking rules from what is stored.

vi.mock('../../lib/sync/own-session', () => ({ holdsSession: () => true }));
vi.mock('../../lib/supabase/browser', () => ({ createSupabaseBrowserClient: () => ({}) }));

const { changeMark, watchTermMarks } = await import('./mark-store');

const USER = '0194f3a2-7c1e-7d3b-9a4f-0000000000aa';
const TERM = '0194f3a2-7c1e-7d3b-9a4f-000000000020';
const DSA = '0194f3a2-7c1e-7d3b-9a4f-0000000000c1';
const OS = '0194f3a2-7c1e-7d3b-9a4f-0000000000c2';
const TODAY = '2026-09-15';
const timezone = 'Asia/Kolkata';

const present = (current: Mark | null) => tapStatus(current, 'present');
const absent = (current: Mark | null) => tapStatus(current, 'absent');
const cancelled = (current: Mark | null) => tapStatus(current, 'cancelled');

let db: SyncDatabase;
const stops: (() => void)[] = [];

function subject(id: string, change: Partial<SyncRows['subjects']> = {}): SyncRows['subjects'] {
  return {
    id,
    user_id: USER,
    term_id: TERM,
    course_id: null,
    name: 'Data Structures',
    code: null,
    type: 'theory',
    target_percent: 75,
    lecture_hours: null,
    credits: null,
    color_index: 0,
    archived_at: null,
    deleted_at: null,
    client_updated_at: '2026-08-13T03:30:00.000Z',
    ...change,
  };
}

/** Follows the term as a screen does: each value in turn. */
function follow() {
  const seen: (TermMarks | null)[] = [];
  const onError = vi.fn();
  stops.push(watchTermMarks(USER, TERM, (value) => seen.push(value), onError));
  return { seen, onError, latest: () => seen.at(-1) };
}

/** A first pull that finds nothing on the server. */
async function pullNothing(): Promise<void> {
  const engine = createSyncEngine({
    db,
    transport: {
      push: () => Promise.resolve([]),
      pull: () => Promise.resolve({ rows: [], maxSeq: 0 }),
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
    const { latest, onError } = follow();
    await vi.waitFor(() => {
      expect(latest()).toMatchObject({ subjects: [{ id: DSA }, { id: OS }], marks: [] });
    });
    expect(latest()?.subjects).toHaveLength(2);

    await changeMark(USER, { subjectId: DSA, date: TODAY, timezone }, present);
    await vi.waitFor(() => {
      expect(latest()?.marks).toMatchObject([
        { subject_id: DSA, date: TODAY, status: 'present', sessions: 1 },
      ]);
    });
    await changeMark(USER, { subjectId: DSA, date: TODAY, timezone }, present);
    await vi.waitFor(() => {
      expect(latest()?.marks).toEqual([]);
    });

    await db.subjects.update(OS, { archived_at: '2026-09-15T03:30:00.000Z' });
    await vi.waitFor(() => {
      expect(latest()?.subjects).toMatchObject([{ id: DSA }]);
    });
    expect(onError).not.toHaveBeenCalled();
  });

  it("HOME-U-001 without a subject, isn't sure there is none before a first pull has finished", async () => {
    await db.subjects.clear();
    const { seen, latest } = follow();
    await vi.waitFor(() => {
      expect(seen).toEqual([null]);
    });
    await pullNothing();
    await vi.waitFor(() => {
      expect(latest()).toEqual({ subjects: [], marks: [] });
    });
  });

  it('tells nothing more once stopped', async () => {
    const { seen } = follow();
    await vi.waitFor(() => {
      expect(seen).toHaveLength(1);
    });
    for (const stop of stops.splice(0)) stop();
    await changeMark(USER, { subjectId: DSA, date: TODAY, timezone }, present);
    await new Promise((resolve) => setImmediate(resolve));
    expect(seen).toHaveLength(1);
  });
});

describe('5.1 marking a day', () => {
  const target = { subjectId: DSA, date: TODAY, timezone };

  it('ATT-F-010 sets, changes and clears the mark, and queues it for the server', async () => {
    expect(await changeMark(USER, target, present)).toEqual({
      mark: { status: 'present', sessions: 1 },
    });
    expect(await stored(DSA)).toMatchObject({
      user_id: USER,
      subject_id: DSA,
      date: TODAY,
      status: 'present',
      sessions: 1,
      deleted_at: null,
    });
    expect(await changeMark(USER, target, absent)).toEqual({
      mark: { status: 'absent', sessions: 1 },
    });
    expect(await changeMark(USER, target, absent)).toEqual({ mark: null });
    expect((await stored(DSA))?.deleted_at).not.toBeNull();
    // The same press again: it was cleared, so this marks it, in the one row that the day has.
    expect(await changeMark(USER, target, absent)).toEqual({
      mark: { status: 'absent', sessions: 1 },
    });
    expect(await db.attendance_marks.count()).toBe(1);
    const queued = await db.outbox.toArray();
    expect(queued.map(({ op }) => op)).toEqual(['upsert', 'upsert', 'delete', 'upsert']);
  });

  it('ATT-F-011 ×2 counts the day twice and once again; without a mark, or on "No class", it changes and sends nothing', async () => {
    expect(await changeMark(USER, target, toggleDouble)).toEqual({ mark: null });
    expect(await db.outbox.count()).toBe(0);
    await changeMark(USER, target, cancelled);
    expect(await changeMark(USER, target, toggleDouble)).toEqual({
      mark: { status: 'cancelled', sessions: 1 },
    });
    expect(await db.outbox.count()).toBe(1);
    await changeMark(USER, target, present);
    expect(await changeMark(USER, target, toggleDouble)).toEqual({
      mark: { status: 'present', sessions: 2 },
    });
    expect(await changeMark(USER, target, toggleDouble)).toEqual({
      mark: { status: 'present', sessions: 1 },
    });
  });

  it('PERF-N-004 two quick presses both count, the second from what the first saved', async () => {
    const [first, second] = await Promise.all([
      changeMark(USER, target, present),
      changeMark(USER, target, toggleDouble),
    ]);
    expect(first).toEqual({ mark: { status: 'present', sessions: 1 } });
    expect(second).toEqual({ mark: { status: 'present', sessions: 2 } });
  });

  it("ATT-301 refuses a day that hasn't come at the college, and writes nothing", async () => {
    const tomorrow = { ...target, date: '2026-09-16' };
    expect(await changeMark(USER, tomorrow, present)).toBe('ATT-301');
    // 18:30 UTC on the 15th is midnight in India: the 16th has come there, and only there.
    vi.setSystemTime(new Date('2026-09-15T18:30:00Z'));
    expect(await changeMark(USER, { ...tomorrow, timezone: 'UTC' }, present)).toBe('ATT-301');
    expect(await db.outbox.count()).toBe(0);
    expect(await changeMark(USER, tomorrow, present)).toEqual({
      mark: { status: 'present', sessions: 1 },
    });
  });

  it('ATT-302 refuses a subject archived or deleted meanwhile, and writes nothing', async () => {
    const at = '2026-09-15T03:30:00.000Z';
    await db.subjects.update(DSA, { archived_at: at });
    expect(await changeMark(USER, target, present)).toBe('ATT-302');
    await db.subjects.update(DSA, { archived_at: null, deleted_at: at });
    expect(await changeMark(USER, target, present)).toBe('ATT-302');
    await db.subjects.delete(DSA);
    expect(await changeMark(USER, target, present)).toBe('ATT-302');
    expect(await db.outbox.count()).toBe(0);
  });
});
