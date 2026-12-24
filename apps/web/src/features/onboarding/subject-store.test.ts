import type { SubjectDraft } from '@attendo/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// D4: step 3 saves through the sync engine (4.4.4) and waits for the push; a second try never
// saves the subjects twice but keeps the student's changes; the engine always stops and the
// database closes.

const calls: string[] = [];
interface StoredRow {
  id: string;
  course_id: string | null;
  name: string;
  code: string | null;
}
const state = vi.hoisted(() => ({
  stored: [] as StoredRow[],
  snapshot: { pending: 0, dead: 0, lastError: null as string | null },
}));
const engine = {
  save: vi.fn((_table: string, row: { name: string }) => {
    calls.push(`save ${row.name}`);
    return Promise.resolve(row);
  }),
  remove: vi.fn((_table: string, id: string) => {
    calls.push(`remove ${id}`);
    return Promise.resolve(null);
  }),
  sync: vi.fn(() => {
    calls.push('sync');
    return Promise.resolve();
  }),
  snapshot: vi.fn(() => Promise.resolve(state.snapshot)),
  stop: vi.fn(() => calls.push('stop')),
  idle: vi.fn(() => {
    calls.push('idle');
    return Promise.resolve();
  }),
};
const db = {
  subjects: {
    where: () => ({
      equals: () => ({ filter: () => ({ toArray: () => Promise.resolve(state.stored) }) }),
    }),
  },
  close: vi.fn(() => calls.push('close')),
};
vi.mock('@attendo/sync', () => ({
  openSyncDatabase: () => db,
  createSyncEngine: () => engine,
  createRpcTransport: () => 'transport',
  browserEnvironment: () => 'environment',
  retryDeadEntries: vi.fn(() => {
    calls.push('retry dead');
    return Promise.resolve(0);
  }),
}));
vi.mock('../../lib/supabase/browser', () => ({ createSupabaseBrowserClient: () => 'client' }));
vi.mock('../../lib/sync/own-session', () => ({ holdsSession: () => true }));

const { saveSubjects } = await import('./subject-store');

const draft: SubjectDraft = {
  courseId: null,
  termId: '0194f3a2-7c1e-7d3b-9a4f-000000000020',
  name: 'Data Structures',
  code: 'CA701',
  type: 'theory',
  targetPercent: 75,
  lectureHours: 4,
  credits: 3,
  colorIndex: 0,
};

beforeEach(() => {
  calls.length = 0;
  state.stored = [];
  state.snapshot = { pending: 0, dead: 0, lastError: null };
  engine.save.mockClear();
  engine.remove.mockClear();
});

describe('ONB-F-003 saving the subjects', () => {
  it('ONB-F-003 saves each draft as a row of the user, pushes, then stops and closes', async () => {
    const result = await saveSubjects('user-1', draft.termId, [draft, { ...draft, name: 'Lab' }]);
    expect(result).toEqual({ ok: true });
    expect(calls).toEqual([
      'save Data Structures',
      'save Lab',
      'retry dead',
      'sync',
      'stop',
      'idle',
      'close',
    ]);
    expect(engine.save).toHaveBeenCalledWith(
      'subjects',
      expect.objectContaining({
        user_id: 'user-1',
        term_id: draft.termId,
        target_percent: 75,
        lecture_hours: 4,
        color_index: 0,
        deleted_at: null,
        archived_at: null,
      }),
    );
  });

  it('ONB-F-005 a try after a failed push saves nothing twice and keeps the changes since', async () => {
    state.stored = [
      { id: 'kept', course_id: null, name: 'Data Structures', code: 'CA701' },
      // A course is matched by its course, whatever its name says on the device.
      { id: 'kept-course', course_id: 'course-1', name: 'Renamed', code: null },
      { id: 'unticked', course_id: 'course-9', name: 'Old', code: 'CA799' },
    ];
    const added = { ...draft, name: 'Yoga', code: null };
    const course = { ...draft, courseId: 'course-1', name: 'Networks', code: 'CA703' };
    expect(await saveSubjects('user-1', draft.termId, [draft, course, added])).toEqual({
      ok: true,
    });
    expect(calls).toEqual([
      'remove unticked',
      'save Yoga',
      'retry dead',
      'sync',
      'stop',
      'idle',
      'close',
    ]);
  });

  it('4.4.5 an offline push answers SYNC-201 and a refused one SYNC-203', async () => {
    state.snapshot = { pending: 1, dead: 0, lastError: 'SYNC-201' };
    expect(await saveSubjects('user-1', draft.termId, [draft])).toEqual({
      ok: false,
      code: 'SYNC-201',
    });
    state.snapshot = { pending: 1, dead: 0, lastError: null };
    expect(await saveSubjects('user-1', draft.termId, [draft])).toEqual({
      ok: false,
      code: 'SYNC-203',
    });
    expect(calls.filter((call) => call === 'close')).toHaveLength(2);
  });

  it('SYNC-204 changes refused five times get five more tries, then say so', async () => {
    state.snapshot = { pending: 0, dead: 1, lastError: null };
    expect(await saveSubjects('user-1', draft.termId, [draft])).toEqual({
      ok: false,
      code: 'SYNC-204',
    });
    expect(calls.indexOf('retry dead')).toBeLessThan(calls.indexOf('sync'));
  });
});
