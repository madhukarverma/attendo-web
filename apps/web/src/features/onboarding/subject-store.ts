import type { SubjectDraft } from '@attendo/core';
import { retryDeadEntries } from '@attendo/sync';
import { writeOnDevice } from '../../lib/sync/device-write';
import { subjectRow } from './subject-row';

// Step 3 (ONB-F-003, D4): the subjects go into the student's device database through the sync
// engine, like every personal write (4.4.4), then one push sends them, so the server holds them
// before the step moves on (complete_onboarding checks). Loaded in a chunk of its own when the
// student continues, so the onboarding page stays light.

type SaveCode = 'SYNC-201' | 'SYNC-202' | 'SYNC-203' | 'SYNC-204';

export type SaveResult = { ok: true } | { ok: false; code: SaveCode };

/** A subject's place in the student's choice: its course, or its name and code if added. */
function identity(courseId: string | null, name: string, code: string | null): string {
  return courseId ?? `own:${name}\n${code ?? ''}`;
}

/**
 * Saves the drafts and pushes them. A try after a failed push (or after a reload) finds some of
 * the term's subjects already on the device: it adds only the new choices and removes those the
 * student unticked since, so nothing is saved twice and no change is lost. Changes that failed
 * five times (SYNC-204) get five more tries, as the sync banner's "Retry" gives them.
 */
export function saveSubjects(
  userId: string,
  termId: string,
  drafts: readonly SubjectDraft[],
): Promise<SaveResult> {
  return writeOnDevice(userId, async ({ db, engine }) => {
    const saved = await db.subjects
      .where('term_id')
      .equals(termId)
      .filter((row) => row.deleted_at === null)
      .toArray();
    const wanted = new Set(drafts.map((draft) => identity(draft.courseId, draft.name, draft.code)));
    const kept = new Set<string>();
    for (const row of saved) {
      const key = identity(row.course_id, row.name, row.code);
      if (wanted.has(key)) kept.add(key);
      else await engine.remove('subjects', row.id);
    }
    for (const draft of drafts) {
      if (!kept.has(identity(draft.courseId, draft.name, draft.code))) {
        await engine.save('subjects', subjectRow(userId, draft));
      }
    }
    await retryDeadEntries(db);
    await engine.sync();
    const { pending, dead, lastError } = await engine.snapshot();
    if (lastError !== null) return { ok: false, code: lastError };
    // No transport error: the server refused a change, five times over (SYNC-204) or not yet.
    if (dead > 0) return { ok: false, code: 'SYNC-204' };
    if (pending > 0) return { ok: false, code: 'SYNC-203' };
    return { ok: true };
  });
}
