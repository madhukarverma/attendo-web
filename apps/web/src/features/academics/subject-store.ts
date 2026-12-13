import {
  newId,
  nextColorIndex,
  systemClock,
  type SubjectDraft,
  type SubjectFields,
} from '@attendo/core';
import { openSyncDatabase, watchRows, type SyncRows } from '@attendo/sync';
import { writeOnDevice } from '../../lib/sync/device-write';

// A term's subjects on this device (spec 6.4, ONB-F-006): followed as they change, and written
// like every personal change (4.4.4), to the device database first, so the list shows it at once
// and it works offline; the tab running sync pushes it when the screen asks. Loaded in a chunk of
// its own, after the page.

export type SubjectRow = SyncRows['subjects'];

/** Follows the term's subjects (archived too, deleted ones never) until the returned stop. */
export function watchSubjects(
  userId: string,
  termId: string,
  listener: (rows: SubjectRow[]) => void,
  onError: (error: unknown) => void,
): () => void {
  const db = openSyncDatabase(userId);
  const stop = watchRows(db, 'subjects', 'term_id', termId, listener, onError);
  return () => {
    stop();
    db.close();
  };
}

function newRow(
  userId: string,
  termId: string,
): Pick<SubjectRow, 'id' | 'user_id' | 'term_id' | 'archived_at' | 'deleted_at'> {
  return { id: newId(), user_id: userId, term_id: termId, archived_at: null, deleted_at: null };
}

/** ONB-F-003's choices for a term that has no subjects yet (Settings shows the same step). */
export function addSubjects(userId: string, drafts: readonly SubjectDraft[]): Promise<void> {
  return writeOnDevice(userId, async ({ engine }) => {
    for (const draft of drafts) {
      await engine.save('subjects', {
        ...newRow(userId, draft.termId),
        course_id: draft.courseId,
        name: draft.name,
        code: draft.code,
        type: draft.type,
        target_percent: draft.targetPercent,
        lecture_hours: draft.lectureHours,
        credits: draft.credits,
        color_index: draft.colorIndex,
      });
    }
  });
}

export interface NewSubject {
  termId: string;
  fields: SubjectFields;
  /** The college's minimum attendance (ONB-F-003). */
  targetPercent: number;
}

/** A subject the student adds by hand, in the colour the term's subjects use least. */
export function addSubject(userId: string, subject: NewSubject): Promise<SubjectRow> {
  return writeOnDevice(userId, async ({ db, engine }) => {
    const active = await db.subjects
      .where('term_id')
      .equals(subject.termId)
      .filter((row) => row.deleted_at === null && row.archived_at === null)
      .toArray();
    return engine.save('subjects', {
      ...newRow(userId, subject.termId),
      course_id: null,
      ...subject.fields,
      target_percent: subject.targetPercent,
      lecture_hours: null,
      credits: null,
      color_index: nextColorIndex(active.map((row) => row.color_index)),
    });
  });
}

/**
 * Changes the subject as it is stored now (a pull may have changed other fields since the list
 * showed it). Null when the device no longer has it.
 */
async function change(
  userId: string,
  id: string,
  update: (stored: SubjectRow) => Partial<SubjectRow>,
): Promise<SubjectRow | null> {
  return writeOnDevice(userId, async ({ db, engine }) => {
    const stored = await db.subjects.get(id);
    if (stored === undefined || stored.deleted_at !== null) return null;
    return engine.save('subjects', { ...stored, ...update(stored) });
  });
}

/** A subject's name, code and type, as the student edits them. */
export function editSubject(
  userId: string,
  id: string,
  fields: SubjectFields,
): Promise<SubjectRow | null> {
  return change(userId, id, () => fields);
}

/** Archives a subject, or restores it: an archived subject keeps its marks (6.4). */
export function setArchived(
  userId: string,
  id: string,
  archived: boolean,
): Promise<SubjectRow | null> {
  return change(userId, id, (stored) => ({
    archived_at: archived ? (stored.archived_at ?? systemClock.now().toISOString()) : null,
  }));
}
