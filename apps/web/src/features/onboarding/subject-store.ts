import { newId, systemClock, type SubjectDraft } from '@attendo/core';
import {
  browserEnvironment,
  createRpcTransport,
  createSyncEngine,
  openSyncDatabase,
} from '@attendo/sync';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';

// Step 3 (ONB-F-003, D4): the subjects go into the student's device database through the sync
// engine, like every personal write (4.4.4), then one push sends them, so the server holds them
// before the step moves on (complete_onboarding checks). Loaded in a chunk of its own when the
// student continues, so the onboarding page stays light.

type SaveCode = 'SYNC-201' | 'SYNC-202' | 'SYNC-203';

export type SaveResult = { ok: true } | { ok: false; code: SaveCode };

/**
 * Saves the drafts and pushes them. A try after a failed push (or after a reload) finds the
 * term's subjects already on the device and only pushes again, so nothing is saved twice.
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
      .count();
    if (saved === 0) {
      for (const draft of drafts) {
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
    await engine.sync();
    const { pending, dead, lastError } = await engine.snapshot();
    if (lastError !== null) return { ok: false, code: lastError };
    // Still queued with no transport error: the server refused a change (SYNC-203).
    if (pending > 0 || dead > 0) return { ok: false, code: 'SYNC-203' };
    return { ok: true };
  } finally {
    // The packages/sync rule: stop, wait for a run in progress, then close.
    engine.stop();
    await engine.idle();
    db.close();
  }
}
