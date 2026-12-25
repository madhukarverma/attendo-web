import {
  attendanceTone,
  shortName,
  type AttendanceSummary,
  type AttendanceTone,
  type CourseRecord,
  type createSummaryMemo,
  type IsoDate,
  type Mark,
} from '@attendo/core';
import type { SubjectRow } from '../academics';
import type { DayMark, TermMarks } from './term-marks';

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
    lectureHours: subject.lecture_hours,
  });
  return {
    id: subject.id,
    name: subject.name,
    shortName: shortName({
      name: subject.name,
      courseShortName: courses.find((course) => course.id === subject.course_id)?.shortName,
      subjectType: subject.type,
    }),
    targetPercent: subject.target_percent,
    summary,
    tone: attendanceTone(summary, subject.target_percent),
  };
}

/** One subject on the Classes screen, for one day. */
export interface ClassRow extends SubjectNumbers {
  /** The day's mark; null for none. */
  mark: Mark | null;
  /** The subject was archived while its row was on the screen. */
  archived: boolean;
}

export interface ClassRowsInput extends SubjectNumbersInput {
  date: IsoDate;
  /** Rows whose press found the subject archived (ATT-302). They keep their place, for the note. */
  refused: readonly ClassRow[];
}

const BY_NAME = new Intl.Collator('en-IN', { numeric: true });

/** The day's rows, A to Z by short name (Stage 2 D5: the timetable's order comes with Stage 3). */
export function classRows(
  { subjects, marks }: TermMarks,
  { date, refused, ...input }: ClassRowsInput,
): ClassRow[] {
  const bySubject = new Map<string, DayMark[]>();
  for (const mark of marks) {
    const own = bySubject.get(mark.subject_id);
    if (own) own.push(mark);
    else bySubject.set(mark.subject_id, [mark]);
  }
  const rows = subjects.map((subject): ClassRow => {
    const own = bySubject.get(subject.id) ?? [];
    const marked = own.find((mark) => mark.date === date);
    return {
      ...subjectNumbers(subject, own, input),
      mark: marked ? { status: marked.status, sessions: marked.sessions } : null,
      archived: false,
    };
  });
  const gone = refused
    .filter((row) => !subjects.some((subject) => subject.id === row.id))
    .map((row) => ({ ...row, archived: true }));
  return [...rows, ...gone].sort(
    (a, b) => BY_NAME.compare(a.shortName, b.shortName) || BY_NAME.compare(a.name, b.name),
  );
}
