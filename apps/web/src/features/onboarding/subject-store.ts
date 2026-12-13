import { newId, systemClock, type SubjectDraft } from '@attendo/core';
import {
  browserEnvironment,
  createRpcTransport,
  createSyncEngine,
  openSyncDatabase,
  retryDeadEntries,
} from '@attendo/sync';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';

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
export async function saveSubjects(
  userId: string,
  termId: string,
  drafts: readonly SubjectDraft[],
): Promise<SaveResult> {
  const db = openSyncDatabase(userId);
  const engine = createSyncEngine({
    db,
    transport: createRpcTransport(createSupabaseBrowserClient()),
    clock: systemClock,
    environment: browserEnvironment(),
  });
  try {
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
        await engine.save('subjects', {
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
        });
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
  } finally {
    // The packages/sync rule: stop, wait for a run in progress, then close.
    engine.stop();
    await engine.idle();
    db.close();
  }
}
