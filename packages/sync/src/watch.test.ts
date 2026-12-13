import { fixedClock } from '@attendo/core';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { deleteRow, saveRow } from './local-write';
import {
  freshDatabase,
  movableClock,
  preferencesInput,
  subjectInput,
  USER,
} from './test-support/rows';
import { watchRow, watchRows } from './watch';

const clock = fixedClock('2026-09-15T09:00:00+05:30');
const db = freshDatabase();

afterEach(async () => {
  await db.user_preferences.clear();
  await db.subjects.clear();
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
      TERM,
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
    const stop = watchRows(db, 'unknown_table' as 'subjects', 'term_id', TERM, vi.fn(), onError);
    await vi.waitFor(() => {
      expect(onError).toHaveBeenCalled();
    });
    stop();
  });
});
