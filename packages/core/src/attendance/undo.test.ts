import { describe, expect, test } from 'vitest';
import { recordUndo, takeUndo, type UndoEntry, type UndoHistory } from './undo';

const entry = (n: number): UndoEntry => ({
  subjectId: `subject-${String(n)}`,
  date: '2026-09-15',
  previous: null,
});

const record = (entries: UndoEntry[]) => entries.reduce<UndoHistory>(recordUndo, []);

describe('ATT-F-030 undo', () => {
  test('ATT-F-030 gives back the newest change first, with its own day and what it held', () => {
    const cleared: UndoEntry = { subjectId: 'dsa', date: '2026-09-14', previous: null };
    const replaced: UndoEntry = {
      subjectId: 'os',
      date: '2026-09-11',
      previous: { status: 'present', sessions: 2 },
    };
    const first = takeUndo(record([cleared, replaced]));
    expect(first?.entry).toEqual(replaced);
    const second = takeUndo(first?.rest ?? []);
    expect(second).toEqual({ entry: cleared, rest: [] });
  });

  test('ATT-F-030 has nothing to undo in an empty history', () => {
    expect(takeUndo([])).toBeNull();
  });

  test('ATT-F-030 keeps the newest 50 changes', () => {
    const all = Array.from({ length: 55 }, (_, index) => entry(index + 1));
    expect(record(all)).toEqual(all.slice(5));
  });

  test('ATT-F-030 a history is never changed in place, so React sees each change', () => {
    const before = record([entry(1)]);
    recordUndo(before, entry(2));
    takeUndo(before);
    expect(before).toEqual([entry(1)]);
  });
});
