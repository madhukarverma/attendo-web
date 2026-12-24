'use client';
import type { UndoEntry } from '@attendo/core';
import { useState } from 'react';
import type { ClassRow } from '../class-rows';
import type { ClassesDay } from './use-classes';

type Change = Pick<UndoEntry, 'subjectId' | 'date'> & { undone: boolean };

/** The last change of a view: the subject as it is now, and whether it was an undo. */
interface Told {
  row: ClassRow;
  undone: boolean;
}

/**
 * What List or Swipe did last, for the line that says it (A11Y-N-001). Null once another day shows,
 * and when it couldn't be saved: a note says that.
 */
export function useTold(day: ClassesDay): [told: Told | null, tell: (change: Change) => void] {
  const [last, setLast] = useState<Change | null>(null);
  if (last !== null && last.date !== day.date) setLast(null);
  if (last === null || day.failures.has(last.subjectId)) return [null, setLast];
  const row = day.rows.find((one) => one.id === last.subjectId);
  return [row ? { row, undone: last.undone } : null, setLast];
}
