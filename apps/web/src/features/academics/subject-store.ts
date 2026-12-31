import { systemClock, type SubjectDetails, type SubjectDraft } from '@attendo/core';
import { watchRows, type SyncRows } from '@attendo/sync';
import { followDevice } from '../../lib/sync/device-read';
import { afterWrites, writeOnDevice } from '../../lib/sync/device-write';
import { subjectColumns, subjectRow } from '../onboarding';

// A term's subjects on this device (spec 6.4, ONB-F-006): followed as they change, and written
// like every personal change (4.4.4), to the device database first, so the list shows it at once
// and it works offline; sync pushes it soon after. Loaded in a chunk of its own, after the page.

export type SubjectRow = SyncRows['subjects'];

/** Follows the term's subjects (archived too, deleted ones never) until the returned stop. */
export function watchSubjects(
  userId: string,
  termId: string,
  listener: (rows: SubjectRow[]) => void,
  onError: (error: unknown) => void,
): () => void {
  return followDevice(
    userId,
    (db) => watchRows(db, 'subjects', 'term_id', [termId], listener, onError),
    onError,
  );
}

/** Whether the term has a subject on this device now, archived ones aside. */
export function hasSubjects(userId: string, termId: string): Promise<boolean> {
  return afterWrites(userId, async ({ db }) => {
    const rows = await db.subjects.where('term_id').equals(termId).toArray();
    return rows.some((row) => row.deleted_at === null && row.archived_at === null);
  });
}

/**
 * New subjects: ONB-F-003's choices for a term that has none yet (Settings shows the same step), or
 * those added later, by hand or from the programme's courses (8.4).
 */
export function addSubjects(userId: string, drafts: readonly SubjectDraft[]): Promise<void> {
  return writeOnDevice(userId, async ({ engine }) => {
    for (const draft of drafts) await engine.save('subjects', subjectRow(userId, draft));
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

/**
 * Saves the subject form (8.4): what the student made different from the subject it opened with,
 * so that what another device changed meanwhile stays.
 */
export function editSubject(
  userId: string,
  opened: SubjectRow,
  details: SubjectDetails,
): Promise<SubjectRow | null> {
  const edits = Object.entries(subjectColumns(details)).filter(
    ([column, value]) => value !== opened[column as keyof SubjectRow],
  );
  return change(userId, opened.id, () => Object.fromEntries(edits));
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
