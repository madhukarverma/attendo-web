import { describe, expect, test } from 'vitest';
import { dropUndo, recordUndo, returnUndo, type UndoEntry, type UndoHistory } from './undo';

const entry = (n: number): UndoEntry => ({
  subjectId: `subject-${String(n)}`,
  date: '2026-09-15',
  previous: null,
});

const record = (entries: UndoEntry[]) => entries.reduce<UndoHistory>(recordUndo, []);

describe('ATT-F-030 undo', () => {
  test('ATT-F-030 the newest change is the last, with its own day and what it held', () => {
    const cleared: UndoEntry = { subjectId: 'dsa', date: '2026-09-14', previous: null };
    const replaced: UndoEntry = {
      subjectId: 'os',
      date: '2026-09-11',
      previous: { status: 'present', sessions: 2 },
    };
    const history = record([cleared, replaced]);
    expect(history.at(-1)).toBe(replaced);
    expect(dropUndo(history, replaced)).toEqual([cleared]);
  });

  test('ATT-F-030 a change that is dropped leaves the others, one that looks the same too', () => {
    // DSA was marked, cleared and marked again on one day: the first and the last look the same.
    const [first, second, third] = [entry(1), entry(2), entry(1)];
    const history = dropUndo(record([first, second, third]), third);
    expect(history).toEqual([first, second]);
    expect(history.at(0)).toBe(first);
    expect(dropUndo(history, third)).toEqual([first, second]);
  });

  test('ATT-F-030 keeps the newest 50 changes', () => {
    const all = Array.from({ length: 55 }, (_, index) => entry(index + 1));
    expect(record(all)).toEqual(all.slice(5));
  });

  test('ATT-F-030 a change whose undo wasn’t saved is the next to undo again', () => {
    const [older, change] = [entry(1), entry(1)];
    const left = record([older, entry(2)]);
    expect(returnUndo(left, change, left)).toEqual([...left, change]);
    // Another subject was marked meanwhile, and this one on another day.
    const now = [entry(3), { ...entry(1), date: '2026-09-14' } as const].reduce(recordUndo, left);
    expect(returnUndo(now, change, left).at(-1)).toBe(change);
  });

  test('ATT-F-030 unless its day was changed since, by a mark or by an older one’s undo', () => {
    const [older, change] = [entry(1), entry(1)];
    const left = record([older]);
    const undone = dropUndo(left, older);
    const marked = recordUndo(left, entry(1));
    const both = recordUndo(undone, entry(1));
    for (const now of [undone, marked, both]) expect(returnUndo(now, change, left)).toBe(now);
  });

  test('ATT-F-030 a history is never changed in place, so React sees each change', () => {
    const one = entry(1);
    const before = record([one]);
    recordUndo(before, entry(2));
    dropUndo(before, one);
    expect(before).toEqual([one]);
  });
});
