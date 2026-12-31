import {
  attendanceTone,
  daySubjects,
  isoWeekday,
  slotsOn,
  type AttendanceSummary,
  type AttendanceTone,
  type CourseRecord,
  type createSummaryMemo,
  type IsoDate,
  type Mark,
  type SlotDetails,
} from '@attendo/core';
import { subjectShortName } from '../../lib/subject-name';
import type { SubjectRow } from '../academics';
import { bySubject, type TermMarks } from './term-marks';

/** A subject and how its attendance stands, as its card and its page show it (spec 8.4). */
export interface SubjectNumbers {
  id: string;
  name: string;
  shortName: string;
  targetPercent: number;
  /** The same object until the subject's own numbers change (PERF-N-016). */
  summary: AttendanceSummary;
  tone: AttendanceTone;
}

export interface SubjectNumbersInput {
  /** The programme's courses, for their own short names (5.2). */
  courses: readonly Pick<CourseRecord, 'id' | 'shortName'>[];
  /** The screen's memo, kept between renders. */
  summaryOf: ReturnType<typeof createSummaryMemo>;
}

/** `marks`: all of this subject, and no other. */
export function subjectNumbers(
  subject: SubjectRow,
  marks: readonly Mark[],
  { courses, summaryOf }: SubjectNumbersInput,
): SubjectNumbers {
  const summary = summaryOf(subject.id, marks, {
    targetPercent: subject.target_percent,
    // With 0 there are none that could be left or over, as without any.
    lectureHours: subject.lecture_hours === 0 ? null : subject.lecture_hours,
  });
  return {
    id: subject.id,
    name: subject.name,
    shortName: subjectShortName(subject, courses),
    targetPercent: subject.target_percent,
    summary,
    tone: attendanceTone(summary, subject.target_percent),
  };
}

/** One subject on the Classes screen, for one day. */
export interface ClassRow extends SubjectNumbers {
  /** The day's mark; null for none. */
  mark: Mark | null;
  /** The subject's classes on the day, in order. */
  classes: readonly SlotDetails[];
  /** The subject was archived while its row was on the screen. */
  archived: boolean;
}

/** A day's rows, each subject in one of the two. */
export interface DayRows {
  /** What the day asks about: the subjects on its timetable, in class order. On a day without
   * classes all of them, A to Z. */
  listed: ClassRow[];
  /** Under "Not on today's timetable (N)", A to Z. */
  folded: ClassRow[];
}

export interface DayRowsInput extends SubjectNumbersInput {
  date: IsoDate;
  /** The day's, from its plan (5.4, 5.5). */
  classes: readonly SlotDetails[];
  /** Rows whose press found the subject archived (ATT-302). They keep their place, for the note. */
  refused: readonly ClassRow[];
}

const BY_NAME = new Intl.Collator('en-IN', { numeric: true });

/** The day's rows in 8.4's order. */
export function dayRows(
  term: TermMarks,
  { date, classes, refused, ...input }: DayRowsInput,
): DayRows {
  const rows = bySubject(term).map(({ subject, marks }): ClassRow => {
    const marked = marks.find((mark) => mark.date === date);
    return {
      ...subjectNumbers(subject, marks, input),
      mark: marked ? { status: marked.status, sessions: marked.sessions } : null,
      classes: [],
      archived: false,
    };
  });
  const gone = refused
    .filter((row) => !term.subjects.some((subject) => subject.id === row.id))
    .map((row) => ({ ...row, archived: true }));
  const all = [...rows, ...gone].sort(
    (a, b) => BY_NAME.compare(a.shortName, b.shortName) || BY_NAME.compare(a.name, b.name),
  );
  // An archived subject's classes have left the timetable, but its row still has them.
  const others = classes.filter(({ subjectId }) => !gone.some((row) => row.id === subjectId));
  const inOrder = slotsOn([...others, ...gone.flatMap((row) => row.classes)], isoWeekday(date));
  const { listed, folded } = daySubjects(all, inOrder);
  return { listed: listed.map(({ row, classes: own }) => ({ ...row, classes: own })), folded };
}
