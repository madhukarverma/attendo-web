import { newId, type SubjectDetails, type SubjectDraft } from '@attendo/core';
import type { RowInput } from '@attendo/sync';

// A chosen subject as the device database stores it (spec 6.4): the one mapping for step 3
// (ONB-F-003), for Settings › Academics, which offers the same step (ONB-F-006), and for the
// subject form there and on a subject's page (8.4).

/** The columns of a subject's own fields, which the student edits. */
export function subjectColumns(subject: SubjectDetails) {
  return {
    name: subject.name,
    code: subject.code,
    type: subject.type,
    target_percent: subject.targetPercent,
    lecture_hours: subject.lectureHours,
    credits: subject.credits,
    color_index: subject.colorIndex,
  };
}

/** A subject's place in the student's choice: its course, or its name and code if added. */
export function subjectIdentity(
  courseId: string | null,
  name: string,
  code: string | null,
): string {
  return courseId ?? `own:${name}\n${code ?? ''}`;
}

/** A new row for the student's draft: a fresh ID, neither archived nor deleted. */
export function subjectRow(userId: string, draft: SubjectDraft): RowInput<'subjects'> {
  return {
    id: newId(),
    user_id: userId,
    term_id: draft.termId,
    course_id: draft.courseId,
    ...subjectColumns(draft),
    archived_at: null,
    deleted_at: null,
  };
}
