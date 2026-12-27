import { attendanceMarkId, localDate, markBlock, systemClock, type Mark } from '@attendo/core';
import { watchRow, watchRows, type SyncDatabase } from '@attendo/sync';
import { followDevice } from '../../lib/sync/device-read';
import { writeOnDevice } from '../../lib/sync/device-write';
import type { SubjectRow } from '../academics';
import type { MarkPlace, TermMarks } from './term-marks';

// Attendance on this device (spec 6.4, 8.4): subjects with their marks, followed as they change,
// and each press written like every personal change (4.4.4), to the device database first, so it
// works offline; sync pushes it soon after. Loaded in a chunk of its own, after the page.

/**
 * Hears the subjects with their marks, now and after each change. Null means that the device has
 * no such subject and hasn't finished a first pull, so there may still be one (HOME-U-001).
 */
type Listener = (value: TermMarks | null) => void;
type OnError = (error: unknown) => void;
/** Hears the subjects as they are now, and whether a first pull had finished by then. */
type TellSubjects = (subjects: SubjectRow[], pulled: boolean) => void;

/** Follows the subjects that `follow` tells of, and their marks, until the returned stop. */
function followMarks(
  userId: string,
  follow: (db: SyncDatabase, tell: TellSubjects) => () => void,
  listener: Listener,
  onError: OnError,
): () => void {
  return followDevice(
    userId,
    (db) => {
      let stopMarks: () => void = () => undefined;
      const stopSubjects = follow(db, (subjects, pulled) => {
        stopMarks();
        if (subjects.length === 0) {
          listener(pulled ? { subjects, marks: [] } : null);
          return;
        }
        stopMarks = watchRows(
          db,
          'attendance_marks',
          'subject_id',
          subjects.map((row) => row.id),
          (marks) => {
            listener({ subjects, marks });
          },
          onError,
        );
      });
      return () => {
        stopSubjects();
        stopMarks();
      };
    },
    onError,
  );
}

/** Follows the term's active subjects. */
export function watchTermMarks(
  userId: string,
  termId: string,
  listener: Listener,
  onError: OnError,
): () => void {
  return followMarks(
    userId,
    (db, tell) =>
      watchRows(
        db,
        'subjects',
        'term_id',
        [termId],
        (rows, pulled) => {
          tell(
            rows.filter((row) => row.archived_at === null),
            pulled,
          );
        },
        onError,
      ),
    listener,
    onError,
  );
}

/** Follows one subject, of any term and archived too. */
export function watchSubjectMarks(
  userId: string,
  subjectId: string,
  listener: Listener,
  onError: OnError,
): () => void {
  return followMarks(
    userId,
    (db, tell) =>
      watchRow(
        db,
        'subjects',
        subjectId,
        (row, pulled) => {
          tell(row === undefined || row.deleted_at !== null ? [] : [row], pulled);
        },
        onError,
      ),
    listener,
    onError,
  );
}

export interface MarkTarget extends MarkPlace {
  /** The college's, for its date now. */
  timezone: string;
}

/** The rule that refused a mark (spec 17): the day is still to come, or the subject is archived. */
export type MarkRefusal = 'ATT-301' | 'ATT-302';

/**
 * Makes a day's mark this one; null for none. It is written as the student saw it at the press,
 * whatever a pull has changed here since: worked out from the stored mark, a press on "Present"
 * could clear one that had just come from another device. Gives the rule that refused it, and
 * nothing is written then. (A day before the term has no buttons to press, and the server takes
 * it, so it isn't looked at here.)
 */
export function saveMark(
  userId: string,
  { subjectId, date, timezone }: MarkTarget,
  mark: Mark | null,
): Promise<MarkRefusal | null> {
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
    return null;
  });
}
