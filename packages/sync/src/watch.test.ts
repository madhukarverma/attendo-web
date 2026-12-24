import { createSummaryMemo, fixedClock } from '@attendo/core';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { deleteRow, saveRow } from './local-write';
import { pullChanges } from './pull';
import { FakeSyncServer } from './test-support/fake-server';
import {
  freshDatabase,
  markInput,
  movableClock,
  preferencesInput,
  subjectInput,
  USER,
} from './test-support/rows';
import { watchPulled, watchRow, watchRows } from './watch';

const clock = fixedClock('2026-09-15T09:00:00+05:30');
const db = freshDatabase();

afterEach(async () => {
  await db.user_preferences.clear();
  await db.subjects.clear();
  await db.attendance_marks.clear();
  await db.outbox.clear();
});

describe('4.4.4 a screen follows a row as it changes', () => {
  test('reports the row now, after each write, and nothing once stopped', async () => {
    const seen: (string | undefined)[] = [];
    const onError = vi.fn();
    const stop = watchRow(db, 'user_preferences', USER, (row) => seen.push(row?.theme), onError);
    await vi.waitFor(() => {
      expect(seen).toEqual([undefined]);
    });

    await saveRow(db, 'user_preferences', preferencesInput({ theme: 'dark' }), clock);
    await vi.waitFor(() => {
      expect(seen).toEqual([undefined, 'dark']);
    });
    await deleteRow(db, 'user_preferences', USER, clock);
    await vi.waitFor(() => {
      expect(seen).toHaveLength(3);
    });

    stop();
    await saveRow(db, 'user_preferences', preferencesInput({ theme: 'light' }), clock);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(seen).toHaveLength(3);
    expect(onError).not.toHaveBeenCalled();
  });

  test('a failed read goes to onError', async () => {
    const onError = vi.fn();
    // A table this database doesn't have: Dexie refuses the read.
    const stop = watchRow(db, 'unknown_table' as 'user_preferences', USER, vi.fn(), onError);
    await vi.waitFor(() => {
      expect(onError).toHaveBeenCalled();
    });
    stop();
  });
});

const TERM = '0190d6a2-0000-7000-8000-0000000000f1';
const OTHER_TERM = '0190d6a2-0000-7000-8000-0000000000f2';

describe('4.4.4 a screen follows a list as it changes (ONB-F-006)', () => {
  test("reports the term's rows in the order they were made, without deleted ones", async () => {
    const seen: string[][] = [];
    const onError = vi.fn();
    // UUID v7 ids sort by the time they were made.
    const later = movableClock();
    const first = subjectInput({ term_id: TERM, name: 'First' }, later);
    later.advance(1);
    const second = subjectInput({ term_id: TERM, name: 'Second' }, later);
    await saveRow(db, 'subjects', second, clock);
    await saveRow(db, 'subjects', first, clock);
    await saveRow(db, 'subjects', subjectInput({ term_id: OTHER_TERM, name: 'Elsewhere' }), clock);
    const stop = watchRows(
      db,
      'subjects',
      'term_id',
      [TERM],
      (rows) => seen.push(rows.map((row) => row.name)),
      onError,
    );
    await vi.waitFor(() => {
      expect(seen).toEqual([['First', 'Second']]);
    });

    await saveRow(db, 'subjects', { ...first, archived_at: clock.now().toISOString() }, clock);
    await vi.waitFor(() => {
      expect(seen).toHaveLength(2);
    });
    await deleteRow(db, 'subjects', second.id, clock);
    await vi.waitFor(() => {
      expect(seen.at(-1)).toEqual(['First']);
    });

    stop();
    await saveRow(db, 'subjects', subjectInput({ term_id: TERM, name: 'Late' }, clock), clock);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(seen.at(-1)).toEqual(['First']);
    expect(onError).not.toHaveBeenCalled();
  });

  test('a failed read goes to onError', async () => {
    const onError = vi.fn();
    const stop = watchRows(db, 'unknown_table' as 'subjects', 'term_id', [TERM], vi.fn(), onError);
    await vi.waitFor(() => {
      expect(onError).toHaveBeenCalled();
    });
    stop();
  });
});

describe('4.4.4 a screen follows marks, by day and by subject', () => {
  const DSA = '0190d6a2-1111-7000-8000-000000000001';
  const MATHS = '0190d6a2-1111-7000-8000-000000000002';
  const LAB = '0190d6a2-1111-7000-8000-000000000003';

  test('the marks of a day, and the marks of several subjects, without cleared ones', async () => {
    const marks = [
      markInput(DSA),
      markInput(MATHS, { status: 'absent' }),
      markInput(LAB),
      markInput(DSA, { date: '2026-09-14' }),
    ];
    for (const mark of marks) await saveRow(db, 'attendance_marks', mark, clock);

    const day: string[][] = [];
    const theory: string[][] = [];
    const onError = vi.fn();
    const stops = [
      watchRows(
        db,
        'attendance_marks',
        'date',
        ['2026-09-15'],
        (rows) => day.push(rows.map((row) => row.subject_id).sort()),
        onError,
      ),
      watchRows(
        db,
        'attendance_marks',
        'subject_id',
        [DSA, MATHS],
        (rows) => theory.push(rows.map((row) => `${row.subject_id} ${row.date}`).sort()),
        onError,
      ),
    ];
    await vi.waitFor(() => {
      expect(day).toEqual([[DSA, MATHS, LAB]]);
      expect(theory).toEqual([[`${DSA} 2026-09-14`, `${DSA} 2026-09-15`, `${MATHS} 2026-09-15`]]);
    });

    await deleteRow(db, 'attendance_marks', markInput(DSA).id, clock);
    await vi.waitFor(() => {
      expect(day.at(-1)).toEqual([MATHS, LAB]);
      expect(theory.at(-1)).toEqual([`${DSA} 2026-09-14`, `${MATHS} 2026-09-15`]);
    });
    for (const stop of stops) stop();
    expect(onError).not.toHaveBeenCalled();
  });

  test('of no subjects, no marks', async () => {
    const listener = vi.fn();
    const stop = watchRows(db, 'attendance_marks', 'subject_id', [], listener, vi.fn());
    await vi.waitFor(() => {
      expect(listener).toHaveBeenCalledWith([]);
    });
    stop();
  });

  test('ATT-F-010 a cleared mark no longer counts in the percentage', async () => {
    const summaryOf = createSummaryMemo();
    const percents: (number | null)[] = [];
    const stop = watchRows(
      db,
      'attendance_marks',
      'subject_id',
      [DSA],
      (rows) => {
        percents.push(summaryOf(DSA, rows, { targetPercent: 75, lectureHours: null }).percent);
      },
      vi.fn(),
    );
    const absent = markInput(DSA, { date: '2026-09-14', status: 'absent' });
    await saveRow(db, 'attendance_marks', markInput(DSA), clock);
    await saveRow(db, 'attendance_marks', absent, clock);
    await vi.waitFor(() => {
      expect(percents.at(-1)).toBe(50);
    });
    await deleteRow(db, 'attendance_marks', absent.id, clock);
    await vi.waitFor(() => {
      expect(percents.at(-1)).toBe(100);
    });
    stop();
  });
});

describe('HOME-U-001 a screen knows whether an empty list was ever fetched', () => {
  test('false until a first pull has finished, then true', async () => {
    const empty = freshDatabase();
    const seen: boolean[] = [];
    const onError = vi.fn();
    const stop = watchPulled(empty, (pulled) => seen.push(pulled), onError);
    await vi.waitFor(() => {
      expect(seen).toEqual([false]);
    });
    const server = new FakeSyncServer(USER, clock);
    await pullChanges(empty, server);
    await vi.waitFor(() => {
      expect(seen).toEqual([false, true]);
    });
    // Later pulls change nothing, so the screen isn't told again.
    await pullChanges(empty, server);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(seen).toEqual([false, true]);
    stop();
    expect(onError).not.toHaveBeenCalled();
  });
});
