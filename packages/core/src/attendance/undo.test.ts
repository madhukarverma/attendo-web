import { describe, expect, test } from 'vitest';
import { tapStatus } from './marking';
import { UNDO_LIMIT, emptyUndoHistory, recordUndo, takeUndo, type UndoEntry } from './undo';

function entry(n: number): UndoEntry {
  return { subjectId: `subject-${String(n)}`, date: '2026-09-15', previous: null };
}

describe('ATT-F-030 undo', () => {
  test('ATT-F-030 undo with an empty history does nothing', () => {
    expect(takeUndo(emptyUndoHistory)).toBeNull();
  });

  test('ATT-F-030 undo restores the previous state on the original date', () => {
    // List mode: DSA was unmarked on 14 Sep, then marked present. The user has since moved to
    // 15 Sep and switched to swipe mode; undo still targets 14 Sep.
    const previous = null;
    const history = recordUndo(emptyUndoHistory, {
      subjectId: 'dsa',
      date: '2026-09-14',
      previous,
    });
    expect(tapStatus(previous, 'present')).toEqual({ status: 'present', sessions: 1 });

    const undone = takeUndo(history);
    expect(undone?.entry).toEqual({ subjectId: 'dsa', date: '2026-09-14', previous: null });
    expect(undone?.rest).toEqual([]);
  });

  test('ATT-F-030 entries come back newest first and keep the previous sessions', () => {
    let history = recordUndo(emptyUndoHistory, entry(1));
    history = recordUndo(history, {
      subjectId: 'os',
      date: '2026-09-15',
      previous: { status: 'present', sessions: 2 },
    });
    const first = takeUndo(history);
    expect(first?.entry.previous).toEqual({ status: 'present', sessions: 2 });
    expect(first && takeUndo(first.rest)?.entry).toEqual(entry(1));
  });

  test('ATT-F-030 keeps at most 50 entries, dropping the oldest', () => {
    let history = emptyUndoHistory;
    for (let n = 1; n <= UNDO_LIMIT + 5; n += 1) history = recordUndo(history, entry(n));
    expect(history).toHaveLength(50);
    expect(history[0]).toEqual(entry(6));
    expect(history.at(-1)).toEqual(entry(55));
  });

  test('ATT-F-030 recording never changes the history it was given', () => {
    const before = recordUndo(emptyUndoHistory, entry(1));
    recordUndo(before, entry(2));
    expect(before).toEqual([entry(1)]);
    expect(emptyUndoHistory).toEqual([]);
  });
});
