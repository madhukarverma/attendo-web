import { fixedClock } from '@attendo/core';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { deleteRow, saveRow } from './local-write';
import { freshDatabase, preferencesInput, USER } from './test-support/rows';
import { watchRow } from './watch';

const clock = fixedClock('2026-09-15T09:00:00+05:30');
const db = freshDatabase();

afterEach(async () => {
  await db.user_preferences.clear();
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
