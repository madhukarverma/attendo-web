import { newId, type SubjectDraft } from '@attendo/core';
import type { RowInput } from '@attendo/sync';

// A chosen subject as the device database stores it (spec 6.4): the one mapping for step 3
// (ONB-F-003) and for Settings › Academics, which offers the same step and adds subjects by hand
// (ONB-F-006).

/** A new row for the student's draft: a fresh ID, neither archived nor deleted. */
export function subjectRow(userId: string, draft: SubjectDraft): RowInput<'subjects'> {
  return {
    id: newId(),
    user_id: userId,
    term_id: draft.termId,
    course_id: draft.courseId,
    name: draft.name,
    code: draft.code,
    type: draft.type,
    target_percent: draft.targetPercent,
    lecture_hours: draft.lectureHours,
    credits: draft.credits,
    color_index: draft.colorIndex,
    archived_at: null,
    deleted_at: null,
  };
}
