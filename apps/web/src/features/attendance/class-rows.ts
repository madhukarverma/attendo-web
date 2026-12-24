import {
  attendanceTone,
  canToggleDouble,
  shortName,
  type AttendanceSummary,
  type AttendanceTone,
  type createSummaryMemo,
  type IsoDate,
  type MarkStatus,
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
  status: MarkStatus | null;
  /** ×2 is on, and whether it can be pressed (ATT-F-011). */
  double: boolean;
  canDouble: boolean;
}

export interface ClassRowsInput {
  date: IsoDate;
  /** The courses' own short names, by course ID (5.2). */
  shortNames: Record<string, string | null>;
  /** The screen's memo, kept between renders. */
  summaryOf: ReturnType<typeof createSummaryMemo>;
}

const BY_NAME = new Intl.Collator('en-IN', { numeric: true });

/** The day's rows, A to Z by short name (Stage 2 D5: the timetable's order comes with Stage 3). */
export function classRows(
  { subjects, marks }: TermMarks,
  { date, shortNames, summaryOf }: ClassRowsInput,
): ClassRow[] {
  const bySubject = new Map<string, DayMark[]>();
  for (const mark of marks) {
    const own = bySubject.get(mark.subject_id);
    if (own) own.push(mark);
    else bySubject.set(mark.subject_id, [mark]);
  }
  return subjects
    .map((subject) => {
      const own = bySubject.get(subject.id) ?? [];
      const mark = own.find((candidate) => candidate.date === date) ?? null;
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
        status: mark?.status ?? null,
        double: mark?.sessions === 2,
        canDouble: canToggleDouble(mark),
      };
    })
    .sort((a, b) => BY_NAME.compare(a.shortName, b.shortName) || BY_NAME.compare(a.name, b.name));
}
