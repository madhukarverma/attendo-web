import type { SheetCopy } from '../../../lib/form-sheet/copy';
import type { NoSubjectsCopy } from '../../academics';

/** The words of a class's form (TT-F-001). */
export interface ClassFormCopy {
  subject: string;
  /** Stands in the list until a subject is chosen. */
  chooseSubject: string;
  weekday: string;
  starts: string;
  ends: string;
  room: string;
  /** Keeps {name} and {time}. */
  overlaps: string;
  overlapsNote: string;
  /** What's wrong with a field; TT-401's is the end's, when it isn't after the start. */
  problems: Record<'subjectId' | 'startsAt' | 'endsAt' | 'room' | 'TT-401', string>;
  delete: string;
}

/** The timetable's page (8.5), resolved on the server from messages/en.json (4.7). */
export interface TimetableCopy extends SheetCopy {
  title: string;
  /** Without a class (9.12). Its action adds one, wherever it stands. */
  empty: Record<'title' | 'text' | 'action', string>;
  noSubjects: NoSubjectsCopy;
  /** Names the switch between the days on a phone. */
  days: string;
  noClasses: string;
  /** Keeps {start} and {end}. */
  timeRange: string;
  editTitle: string;
  form: ClassFormCopy;
  /** What a change did, for a screen reader. Both keep {name}, {day} and {time}. */
  added: string;
  saved: string;
  /** Keeps {name}. */
  deleted: string;
  undo: string;
}
