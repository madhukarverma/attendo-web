import type { SubjectDraft } from '@attendo/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// D4: step 3 saves through the sync engine (4.4.4) and waits for the push; a second try never
// saves the subjects twice; the engine always stops and the database closes.

const calls: string[] = [];
const state = vi.hoisted(() => ({
  stored: 0,
  snapshot: { pending: 0, dead: 0, lastError: null as string | null },
}));
const engine = {
  save: vi.fn((_table: string, row: { name: string }) => {
    calls.push(`save ${row.name}`);
    return Promise.resolve(row);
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
      equals: () => ({ filter: () => ({ count: () => Promise.resolve(state.stored) }) }),
    }),
  },
  close: vi.fn(() => calls.push('close')),
};
vi.mock('@attendo/sync', () => ({
  openSyncDatabase: () => db,
  createSyncEngine: () => engine,
  createRpcTransport: () => 'transport',
  browserEnvironment: () => 'environment',
}));
vi.mock('../../lib/supabase/browser', () => ({ createSupabaseBrowserClient: () => 'client' }));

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
  state.stored = 0;
  state.snapshot = { pending: 0, dead: 0, lastError: null };
  engine.save.mockClear();
});

describe('ONB-F-003 saving the subjects', () => {
  it('ONB-F-003 saves each draft as a row of the user, pushes, then stops and closes', async () => {
    const result = await saveSubjects('user-1', draft.termId, [draft, { ...draft, name: 'Lab' }]);
    expect(result).toEqual({ ok: true });
    expect(calls).toEqual(['save Data Structures', 'save Lab', 'sync', 'stop', 'idle', 'close']);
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

  it('ONB-F-005 a try after a failed push only pushes the subjects already on the device', async () => {
    state.stored = 2;
    expect(await saveSubjects('user-1', draft.termId, [draft])).toEqual({ ok: true });
    expect(engine.save).not.toHaveBeenCalled();
    expect(calls).toEqual(['sync', 'stop', 'idle', 'close']);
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
});
