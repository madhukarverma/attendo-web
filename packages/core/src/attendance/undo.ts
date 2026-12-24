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

/** Oldest first, so the last one is the next to undo. Changing it gives a new history. */
export type UndoHistory<Entry extends UndoEntry = UndoEntry> = readonly Entry[];

/** The history with one more change, keeping the newest 50. */
export function recordUndo<Entry extends UndoEntry>(
  history: UndoHistory<Entry>,
  entry: Entry,
): UndoHistory<Entry> {
  return [...history, entry].slice(-UNDO_LIMIT);
}

/** The history without that very change: it was undone, or it was never saved. */
export function dropUndo<Entry extends UndoEntry>(
  history: UndoHistory<Entry>,
  entry: Entry,
): UndoHistory<Entry> {
  return history.filter((one) => one !== entry);
}
