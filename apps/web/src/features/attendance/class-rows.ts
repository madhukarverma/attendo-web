import {
  attendanceTone,
  shortName,
  type AttendanceSummary,
  type AttendanceTone,
  type createSummaryMemo,
  type IsoDate,
  type Mark,
} from '@attendo/core';
import type { DayMark, TermMarks } from './term-marks';

/** One subject on the Classes screen (spec 8.4), for one day. */
export interface ClassRow {
  id: string;
  name: string;
  shortName: string;
  targetPercent: number;
  /** The same object until the subject's own numbers change (PERF-N-016). */
  summary: AttendanceSummary;
  tone: AttendanceTone;
  /** The day's mark; null for none. */
  mark: Mark | null;
  /** The subject was archived while its row was on the screen. */
  archived: boolean;
}

export interface ClassRowsInput {
  date: IsoDate;
  /** The courses' own short names, by course ID (5.2). */
  shortNames: Record<string, string | null>;
  /** The screen's memo, kept between renders. */
  summaryOf: ReturnType<typeof createSummaryMemo>;
  /** Rows whose press found the subject archived (ATT-302). They keep their place, for the note. */
  refused: readonly ClassRow[];
}

const BY_NAME = new Intl.Collator('en-IN', { numeric: true });

/** The day's rows, A to Z by short name (Stage 2 D5: the timetable's order comes with Stage 3). */
export function classRows(
  { subjects, marks }: TermMarks,
  { date, shortNames, summaryOf, refused }: ClassRowsInput,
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
    const summary = summaryOf(subject.id, own, {
      targetPercent: subject.target_percent,
      lectureHours: subject.lecture_hours,
    });
    return {
      id: subject.id,
      name: subject.name,
      shortName: shortName({
        name: subject.name,
        courseShortName: subject.course_id === null ? null : shortNames[subject.course_id],
        subjectType: subject.type,
      }),
      targetPercent: subject.target_percent,
      summary,
      tone: attendanceTone(summary, subject.target_percent),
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
