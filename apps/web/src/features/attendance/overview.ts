import { displayPercent, overallPercent, pentoseMood, type Mood } from '@attendo/core';
import { subjectNumbers, type SubjectNumbersInput } from './class-rows';
import { bySubject, type TermMarks } from './term-marks';

/** How the whole semester stands, as Home's attendance card shows it (HOME-F-002). */
export interface Overview {
  /** Over every class held, for the screen (5.1): never rounded up to a target that isn't met. */
  percent: number;
  /** Whether a class was held yet; "No class" is none (5.1). */
  begun: boolean;
  /** Pentose's (9.7): neutral until then. */
  mood: Mood;
  subjects: number;
  /** How many of them are below their target. */
  below: number;
  /** The target they all have; null when they differ (Stage 2 D6). */
  target: number | null;
  /** In every subject that has lecture hours; null when none has. */
  lecturesLeft: number | null;
}

/** `term`: with at least one subject. */
export function overview(term: TermMarks, input: SubjectNumbersInput): Overview {
  const subjects = bySubject(term).map(({ subject, marks }) =>
    subjectNumbers(subject, marks, input),
  );
  const begun = subjects.filter(({ summary }) => summary.held > 0);
  const highest = Math.max(...subjects.map(({ targetPercent }) => targetPercent));
  const left = subjects.flatMap(({ summary }) => summary.lecturesLeft ?? []);
  return {
    percent: displayPercent(
      overallPercent(begun.map(({ summary }) => ({ ...summary, archivedAt: null }))),
      highest,
      0,
    ),
    begun: begun.length > 0,
    mood: pentoseMood(begun.map(({ tone }) => tone)),
    subjects: subjects.length,
    below: begun.filter(({ tone }) => tone === 'below').length,
    target: subjects.every(({ targetPercent }) => targetPercent === highest) ? highest : null,
    lecturesLeft: left.length === 0 ? null : left.reduce((sum, lectures) => sum + lectures, 0),
  };
}
