// ATT-F-030: one undo history per Classes screen session, shared by list and swipe modes.
import type { IsoDate } from '../dates/local';
import type { MarkValue } from './marking';

export const UNDO_LIMIT = 50;

export interface UndoEntry {
  subjectId: string;
  /** The date that was marked. Undo restores it there and selects that date. */
  date: IsoDate;
  /** The subject's status and sessions on that date before the change; null = no mark. */
  previous: MarkValue;
}

/** Oldest first. Never mutated: each change returns a new history. */
export type UndoHistory = readonly UndoEntry[];

export const emptyUndoHistory: UndoHistory = [];

/** Records a change, keeping only the newest 50 entries. */
export function recordUndo(history: UndoHistory, entry: UndoEntry): UndoHistory {
  const next = [...history, entry];
  return next.length > UNDO_LIMIT ? next.slice(next.length - UNDO_LIMIT) : next;
}

/** Takes the newest entry. Null when there is nothing to undo. */
export function takeUndo(history: UndoHistory): { entry: UndoEntry; rest: UndoHistory } | null {
  const entry = history.at(-1);
  if (entry === undefined) return null;
  return { entry, rest: history.slice(0, -1) };
}
