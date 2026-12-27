import type { SyncRows } from '@attendo/sync';
import type { TermMarks } from '../features/attendance/term-marks';

type SubjectRow = SyncRows['subjects'];

/** A subject as the device database holds it, for tests: theory, with a target of 75%. */
export function subjectRow(id: string, name: string, change: Partial<SubjectRow> = {}): SubjectRow {
  return {
    id,
    user_id: 'user-1',
    term_id: 'sem-1',
    course_id: null,
    name,
    code: null,
    type: 'theory',
    target_percent: 75,
    lecture_hours: null,
    credits: null,
    color_index: 0,
    archived_at: null,
    deleted_at: null,
    client_updated_at: '2026-09-15T03:30:00.000Z',
    ...change,
  };
}

/** `present` of `held` classes, one a day, from the 13th of August. */
export function past(subjectId: string, present: number, held: number): TermMarks['marks'] {
  return Array.from({ length: held }, (_, day) => ({
    subject_id: subjectId,
    date: `2026-08-${String(13 + day)}`,
    status: day < present ? ('present' as const) : ('absent' as const),
    sessions: 1 as const,
  }));
}

/** The same days, but there was no class. */
export function cancelled(marks: TermMarks['marks']): TermMarks['marks'] {
  return marks.map((mark) => ({ ...mark, status: 'cancelled' }));
}
