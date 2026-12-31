import { systemClock, type IsoDate, type SubjectDraft } from '@attendo/core';
import { watchMeta } from '@attendo/sync';
import { followDevice } from '../../lib/sync/device-read';
import { syncNow, writeOnDevice } from '../../lib/sync/device-write';
import type { DeviceReader } from '../../lib/sync/use-device-data';
import { tryInTime } from '../../lib/try-in-time';
import {
  changeSemesterAction,
  subjectIdentity,
  subjectRow,
  type StepResult,
  type Term,
} from '../onboarding';

// The move to the next semester (ACAD-F-002), and the student's "Later". Loaded in a chunk of its
// own, after the page.

/** The day the student said "Later", as its midnight in UTC: for this device alone. */
const LATER_KEY = 'semester-move-later';

/** Follows the day on which the student last said "Later"; null while they never did. */
export const watchLater: DeviceReader<IsoDate | null> = (userId, _key, listener, onError) =>
  followDevice(
    userId,
    (db) =>
      watchMeta(
        db,
        LATER_KEY,
        (day) => {
          listener(day === undefined ? null : new Date(day).toISOString().slice(0, 10));
        },
        onError,
      ),
    onError,
  );

export function saveLater(userId: string, today: IsoDate): Promise<unknown> {
  return writeOnDevice(userId, ({ db }) =>
    db.meta.put({ key: LATER_KEY, value: Date.parse(today) }),
  );
}

/**
 * The new term gets the drafts that it doesn't have yet, so a move done again, here or in another
 * tab, adds nothing twice; the old one's subjects are archived, never deleted, so their marks stay.
 * All of it at once: a page closed meanwhile leaves no half of it behind.
 */
function moveSubjects(
  userId: string,
  terms: { from: string; to: string },
  drafts: readonly SubjectDraft[],
): Promise<void> {
  return writeOnDevice(userId, ({ db, engine }) =>
    db.transaction('rw', db.subjects, db.outbox, async () => {
      const subjects = await db.subjects
        .where('term_id')
        .anyOf(terms.from, terms.to)
        .filter((row) => row.deleted_at === null)
        .toArray();
      const there = new Set(
        subjects
          .filter((row) => row.term_id === terms.to)
          .map((row) => subjectIdentity(row.course_id, row.name, row.code)),
      );
      for (const draft of drafts) {
        if (!there.has(subjectIdentity(draft.courseId, draft.name, draft.code))) {
          await engine.save('subjects', subjectRow(userId, draft));
        }
      }
      const archivedAt = systemClock.now().toISOString();
      for (const row of subjects) {
        if (row.term_id === terms.from && row.archived_at === null) {
          await engine.save('subjects', { ...row, archived_at: archivedAt });
        }
      }
    }),
  );
}

/** The move is done by then: the student doesn't wait longer for its sending. */
const SEND_FOR_MS = 8000;

export interface SemesterChange {
  institutionId: string;
  /** The ID of the term to leave. */
  from: string;
  next: Pick<Term, 'id' | 'programmeId'>;
}

/**
 * Moves the student on. First this device gets what others have added or archived. Then the server
 * takes the new term, and only then the device its subjects: if the page is closed between the
 * two, Settings › Academics offers the new term's subjects as it does for any term without. They
 * are sent before the move is over, so that the student's other devices don't offer them as well;
 * where that fails, sync goes on trying. Nothing has changed unless it is `ok`, or the answer was
 * lost: then doing it again ends well.
 */
export async function moveSemester(
  userId: string,
  { institutionId, from, next }: SemesterChange,
  drafts: readonly SubjectDraft[],
): Promise<StepResult> {
  const unreached = await syncNow(userId);
  if (unreached !== null) return { ok: false, code: unreached };
  const { programmeId, id: termId } = next;
  const changed = await changeSemesterAction({ institutionId, programmeId, termId });
  if (!changed.ok) return changed;
  await moveSubjects(userId, { from, to: termId }, drafts);
  await tryInTime(syncNow(userId), SEND_FOR_MS);
  return changed;
}
