// ATT-F-030: one undo history per visit to Classes, shared by List and Swipe.
import type { IsoDate } from '../dates/local';
import type { Mark } from './summary';

const UNDO_LIMIT = 50;

export interface UndoEntry {
  subjectId: string;
  /** The day that was marked: undo restores that day, and selects it. */
  date: IsoDate;
  /** What the day held before; null for no mark. */
  previous: Mark | null;
}

/** Oldest first. Recording and taking return a new history. */
export type UndoHistory = readonly UndoEntry[];

/** The history with one more change, keeping the newest 50. */
export function recordUndo(history: UndoHistory, entry: UndoEntry): UndoHistory {
  return [...history, entry].slice(-UNDO_LIMIT);
}

/** The newest change and the history without it; null when there is nothing to undo. */
export function takeUndo(history: UndoHistory): { entry: UndoEntry; rest: UndoHistory } | null {
  const entry = history.at(-1);
  return entry === undefined ? null : { entry, rest: history.slice(0, -1) };
}
