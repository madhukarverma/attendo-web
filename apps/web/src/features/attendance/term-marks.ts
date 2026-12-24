import type { IsoDate, Mark } from '@attendo/core';
import type { SyncRows } from '@attendo/sync';

// A term's subjects with their marks (spec 6.4), and one day's mark among them: plain values, read
// from the device by mark-store.ts and shown by the screens.

export type DayMark = Mark & { subject_id: string; date: IsoDate };

export interface TermMarks {
  /** Not archived, not deleted. */
  subjects: SyncRows['subjects'][];
  /** Every mark of those subjects, in no order. */
  marks: readonly DayMark[];
}

/** What a mark is for. */
export interface MarkPlace {
  subjectId: string;
  date: IsoDate;
}

/** The term with that place's mark changed; null takes it away. */
export function withMark(
  term: TermMarks,
  { subjectId, date }: MarkPlace,
  mark: Mark | null,
): TermMarks {
  const others = term.marks.filter((one) => one.subject_id !== subjectId || one.date !== date);
  return {
    ...term,
    marks: mark === null ? others : [...others, { ...mark, subject_id: subjectId, date }],
  };
}
