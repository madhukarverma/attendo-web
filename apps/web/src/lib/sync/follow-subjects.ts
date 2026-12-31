import { watchRow, watchRows, type SyncDatabase, type SyncRows } from '@attendo/sync';
import { followDevice } from './device-read';

// Subjects on this device with what hangs on them, their marks (8.4) or their weekly classes (5.4),
// followed together as they change. Loaded with the stores that read them, after the page.

type SubjectRow = SyncRows['subjects'];
type OnError = (error: unknown) => void;

/**
 * Which subjects: it tells them now and after each change, and whether a first pull had finished by
 * then (HOME-U-001).
 */
export type SubjectsToFollow = (
  db: SyncDatabase,
  tell: (subjects: SubjectRow[], pulled: boolean) => void,
  onError: OnError,
) => () => void;

/** The term's active subjects. */
export function ofTerm(termId: string): SubjectsToFollow {
  return (db, tell, onError) =>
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
    );
}

/** One subject, of any term and archived too. */
export function ofSubject(subjectId: string): SubjectsToFollow {
  return (db, tell, onError) =>
    watchRow(
      db,
      'subjects',
      subjectId,
      (row, pulled) => {
        tell(row === undefined || row.deleted_at !== null ? [] : [row], pulled);
      },
      onError,
    );
}

/** What of the student's hangs on a subject. */
type SubjectTable = 'attendance_marks' | 'timetable_slots';

/** The subjects and their rows; and whether a first pull had finished before they were read. */
type Listener<T extends SubjectTable> = (
  subjects: SubjectRow[],
  rows: SyncRows[T][],
  pulled: boolean,
) => void;

/** Follows the subjects that `follow` tells of, and their rows in `table`, until the returned stop. */
export function followSubjects<T extends SubjectTable>(
  userId: string,
  follow: SubjectsToFollow,
  table: T,
  listener: Listener<T>,
  onError: OnError,
): () => void {
  return followDevice(
    userId,
    (db) => {
      let stopRows: () => void = () => undefined;
      const stopSubjects = follow(
        db,
        (subjects, pulled) => {
          stopRows();
          if (subjects.length === 0) {
            listener(subjects, [], pulled);
            return;
          }
          stopRows = watchRows<SubjectTable>(
            db,
            table,
            'subject_id',
            subjects.map((row) => row.id),
            (rows, nowPulled) => {
              // A pull may bring rows of subjects that these don't hold yet.
              listener(subjects, rows as SyncRows[T][], pulled && nowPulled);
            },
            onError,
          );
        },
        onError,
      );
      return () => {
        stopSubjects();
        stopRows();
      };
    },
    onError,
  );
}
