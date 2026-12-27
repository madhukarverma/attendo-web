import type { IsoDate, Mark } from '@attendo/core';
import type { SubjectRow } from '../academics';

// Subjects with their marks (spec 6.4), and one day's mark among them: plain values, read from the
// device by mark-store.ts and shown by the screens.

export type DayMark = Mark & { subject_id: string; date: IsoDate };

export interface TermMarks {
  /** The term's, without archived or deleted ones; on a subject's page only that one. */
  subjects: SubjectRow[];
  /** Every mark of those subjects, in no order. */
  marks: readonly DayMark[];
}

/** Each subject with its own marks. */
export function bySubject({
  subjects,
  marks,
}: TermMarks): { subject: SubjectRow; marks: DayMark[] }[] {
  const own = new Map(subjects.map(({ id }) => [id, [] as DayMark[]]));
  for (const mark of marks) own.get(mark.subject_id)?.push(mark);
  return subjects.map((subject) => ({ subject, marks: own.get(subject.id) ?? [] }));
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
