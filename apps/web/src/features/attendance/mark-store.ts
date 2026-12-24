import { attendanceMarkId, localDate, markBlock, systemClock, type Mark } from '@attendo/core';
import { watchPulled, watchRows } from '@attendo/sync';
import { followDevice } from '../../lib/sync/device-read';
import { writeOnDevice } from '../../lib/sync/device-write';
import type { MarkChange, MarkPlace, TermMarks } from './term-marks';

// Attendance on this device (spec 6.4, 8.4): a term's subjects with their marks, followed as they
// change, and each press written like every personal change (4.4.4), to the device database first,
// so it works offline; sync pushes it soon after. Loaded in a chunk of its own, after the page.

/**
 * Follows the term's active subjects with their marks until the returned stop. Null means that the
 * device has no subject and hasn't finished a first pull, so there may still be some (HOME-U-001).
 */
export function watchTermMarks(
  userId: string,
  termId: string,
  listener: (value: TermMarks | null) => void,
  onError: (error: unknown) => void,
): () => void {
  return followDevice(userId, (db) => {
    let stopMarks: () => void = () => undefined;
    const stopSubjects = watchRows(
      db,
      'subjects',
      'term_id',
      [termId],
      (rows) => {
        const subjects = rows.filter((row) => row.archived_at === null);
        stopMarks();
        stopMarks =
          subjects.length === 0
            ? watchPulled(
                db,
                (pulled) => {
                  listener(pulled ? { subjects, marks: [] } : null);
                },
                onError,
              )
            : watchRows(
                db,
                'attendance_marks',
                'subject_id',
                subjects.map((row) => row.id),
                (marks) => {
                  listener({ subjects, marks });
                },
                onError,
              );
      },
      onError,
    );
    return () => {
      stopSubjects();
      stopMarks();
    };
  });
}

export interface MarkTarget extends MarkPlace {
  /** The college's, for its date now. */
  timezone: string;
}

/** The rule that refused a mark (spec 17): the day is still to come, or the subject is archived. */
export type MarkRefusal = 'ATT-301' | 'ATT-302';

/**
 * Changes a day's mark, starting from what the device has now: a pull may have changed it since
 * the screen showed it. Gives the mark that is there afterwards, or the rule that refused it; then
 * nothing is written. (A day before the term has no buttons to press, and the server takes it, so
 * it isn't looked at here.)
 */
export function changeMark(
  userId: string,
  { subjectId, date, timezone }: MarkTarget,
  change: MarkChange,
): Promise<{ mark: Mark | null } | MarkRefusal> {
  return writeOnDevice(userId, async ({ db, engine }) => {
    const subject = await db.subjects.get(subjectId);
    const block = markBlock({
      date,
      today: localDate(systemClock.now(), timezone),
      termStartsOn: null,
      archived: subject?.archived_at !== null || subject.deleted_at !== null,
    });
    if (block !== null) return block === 'archived' ? 'ATT-302' : 'ATT-301';

    const id = attendanceMarkId(userId, subjectId, date);
    const stored = await db.attendance_marks.get(id);
    const current =
      stored?.deleted_at === null ? { status: stored.status, sessions: stored.sessions } : null;
    const mark = change(current);
    if (mark === current) return { mark };
    if (mark === null) {
      await engine.remove('attendance_marks', id);
    } else {
      await engine.save('attendance_marks', {
        id,
        user_id: userId,
        subject_id: subjectId,
        date,
        ...mark,
        deleted_at: null,
      });
    }
    return { mark };
  });
}
