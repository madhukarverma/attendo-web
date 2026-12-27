import type { SubjectDetails, SubjectDraft } from '@attendo/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { subjectRow } from '../../test/subject-row';
import type { SubjectRow } from './subject-store';

// ONB-F-006, spec 4.4.4: a term's subjects on the device, followed and written through the sync
// engine (the engine validates and queues each change; the running tab pushes it).

vi.hoisted(() => {
  // The onboarding module's entry (its subject rows) also brings its pages, which read the public
  // variables.
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'ci-placeholder-anon-key-not-a-secret');
});

const USER = '0194f3a2-7c1e-7d3b-9a4f-0000000000aa';
const TERM = '0194f3a2-7c1e-7d3b-9a4f-000000000020';

const device = vi.hoisted(() => {
  const stored = new Map<string, unknown>();
  const engine = { save: vi.fn((_table: string, row: unknown) => Promise.resolve(row)) };
  const db = {
    open: vi.fn(() => Promise.resolve()),
    close: vi.fn(),
    subjects: { get: vi.fn((id: string) => Promise.resolve(stored.get(id))) },
  };
  return { stored, engine, db };
});
vi.mock('../../lib/sync/device-write', () => ({
  writeOnDevice: (_user: string, task: (writer: unknown) => Promise<unknown>) =>
    task({ db: device.db, engine: device.engine }),
}));
const sync = vi.hoisted(() => ({
  unwatch: vi.fn(),
  openSyncDatabase: vi.fn(),
  watchRows: vi.fn(),
}));
vi.mock('@attendo/sync', () => sync);
vi.mock('../../lib/sync/own-session', () => ({ holdsSession: () => true }));

const { addSubjects, editSubject, setArchived, watchSubjects } = await import('./subject-store');

function stored(id: string, change: Partial<SubjectRow> = {}): SubjectRow {
  const row = subjectRow(id, 'Data Structures', { user_id: USER, term_id: TERM, ...change });
  device.stored.set(id, row);
  return row;
}

const dsa: SubjectDetails = {
  name: 'DSA',
  code: null,
  type: 'lab',
  targetPercent: 85,
  lectureHours: 45,
  credits: 3.5,
  colorIndex: 6,
};
const dsaColumns = {
  name: 'DSA',
  code: null,
  type: 'lab' as const,
  target_percent: 85,
  lecture_hours: 45,
  credits: 3.5,
  color_index: 6,
};

beforeEach(() => {
  device.stored.clear();
  device.engine.save.mockClear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-09-15T09:00:00+05:30'));
});
afterEach(() => {
  vi.useRealTimers();
});

describe('ONB-F-006 following the term on this device', () => {
  it('watches the term by its index and closes the database when stopped', async () => {
    sync.openSyncDatabase.mockReturnValue(device.db);
    sync.watchRows.mockReturnValue(sync.unwatch);
    const listener = vi.fn();
    const onError = vi.fn();
    const stop = watchSubjects(USER, TERM, listener, onError);
    expect(sync.openSyncDatabase).toHaveBeenCalledWith(USER);
    await vi.waitFor(() => {
      expect(sync.watchRows).toHaveBeenCalledWith(
        device.db,
        'subjects',
        'term_id',
        [TERM],
        listener,
        onError,
      );
    });
    stop();
    expect(sync.unwatch).toHaveBeenCalled();
    expect(device.db.close).toHaveBeenCalled();
  });

  it("9.12 says when the device's database can't be opened", async () => {
    const error = new Error('Internal error opening backing store');
    sync.openSyncDatabase.mockReturnValue(device.db);
    device.db.open.mockRejectedValueOnce(error);
    const onError = vi.fn();
    watchSubjects(USER, TERM, vi.fn(), onError);
    await vi.waitFor(() => {
      expect(onError).toHaveBeenCalledExactlyOnceWith(error);
    });
  });
});

describe('ONB-F-006 writing subjects', () => {
  it('ONB-F-003 the chosen courses become subjects of the term, each with a new id', async () => {
    const draft: SubjectDraft = {
      courseId: '0194f3a2-7c1e-7d3b-9a4f-0000000000c1',
      termId: TERM,
      name: 'Data Structures',
      code: 'CA701',
      type: 'theory',
      targetPercent: 75,
      lectureHours: 4,
      credits: 3,
      colorIndex: 2,
    };
    await addSubjects(USER, [draft, { ...draft, courseId: null, name: 'Seminar', code: null }]);
    expect(device.engine.save).toHaveBeenCalledTimes(2);
    const [table, first] = device.engine.save.mock.calls[0] as [string, SubjectRow];
    expect(table).toBe('subjects');
    expect(first.id).toMatch(/^[0-9a-f-]{36}$/);
    expect({ ...first, id: 'new' }).toEqual({
      id: 'new',
      user_id: USER,
      term_id: TERM,
      course_id: draft.courseId,
      name: 'Data Structures',
      code: 'CA701',
      type: 'theory',
      target_percent: 75,
      lecture_hours: 4,
      credits: 3,
      color_index: 2,
      archived_at: null,
      deleted_at: null,
    });
    const second = device.engine.save.mock.calls[1]?.[1] as SubjectRow;
    expect(second.id).not.toBe(first.id);
    expect(second.course_id).toBeNull();
  });

  it('a subject added by hand is of no course, with everything the form gave', async () => {
    await addSubjects(USER, [{ ...dsa, termId: TERM, courseId: null }]);
    expect(device.engine.save).toHaveBeenCalledExactlyOnceWith('subjects', {
      ...dsaColumns,
      id: expect.stringMatching(/^[0-9a-f-]{36}$/) as string,
      user_id: USER,
      term_id: TERM,
      course_id: null,
      archived_at: null,
      deleted_at: null,
    });
  });

  it('8.4 an edit changes what the form has, and nothing else', async () => {
    const row = stored('a', { course_id: '0194f3a2-7c1e-7d3b-9a4f-0000000000c1', sync_seq: 41 });
    await editSubject(USER, row, dsa);
    expect(device.engine.save).toHaveBeenCalledWith('subjects', { ...row, ...dsaColumns });
  });

  it('8.4 an edit leaves what another device changed since the form opened', async () => {
    const opened = stored('a', dsaColumns);
    const pulled = stored('a', { ...dsaColumns, target_percent: 90, color_index: 1 });
    await editSubject(USER, opened, { ...dsa, lectureHours: 40, colorIndex: 2 });
    expect(device.engine.save).toHaveBeenCalledWith('subjects', {
      ...pulled,
      lecture_hours: 40,
      // Changed on both: this edit is the later one.
      color_index: 2,
    });
  });

  it('archiving stamps the time once; restoring clears it; marks stay (6.4)', async () => {
    stored('a');
    const archived = await setArchived(USER, 'a', true);
    expect(archived?.archived_at).toBe('2026-09-15T03:30:00.000Z');
    device.stored.set('a', archived);
    vi.setSystemTime(new Date('2026-09-16T09:00:00+05:30'));
    expect((await setArchived(USER, 'a', true))?.archived_at).toBe('2026-09-15T03:30:00.000Z');
    expect((await setArchived(USER, 'a', false))?.archived_at).toBeNull();
  });

  it('a subject gone from the device (deleted elsewhere) is left alone', async () => {
    const gone = stored('gone', { deleted_at: '2026-09-15T03:30:00Z' });
    expect(await editSubject(USER, gone, dsa)).toBeNull();
    expect(await setArchived(USER, 'missing', true)).toBeNull();
    expect(device.engine.save).not.toHaveBeenCalled();
  });
});
