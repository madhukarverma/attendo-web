import type { SyncRows } from '@attendo/sync';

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
