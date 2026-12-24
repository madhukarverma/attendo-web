// PERF-N-016: summaries memoised by the version of their data, so marking one subject gives the
// others the very same summary object, and React skips their rows.
import {
  summarize,
  tally,
  type AttendanceRules,
  type AttendanceSummary,
  type Mark,
} from './summary';

type Summarize = (
  subjectId: string,
  marks: readonly Mark[],
  rules: AttendanceRules,
) => AttendanceSummary;

/**
 * `summarize` with a memory: each subject's last summary, for as long as its numbers stay the
 * same. The version is those numbers, not the time of the last change, because a pull can bring
 * a mark older than the newest one here.
 */
export function createSummaryMemo(): Summarize {
  const kept = new Map<string, { version: string; summary: AttendanceSummary }>();
  return (subjectId, marks, rules) => {
    const { present, absent } = tally(marks);
    const version = JSON.stringify([present, absent, rules.targetPercent, rules.lectureHours]);
    const last = kept.get(subjectId);
    if (last?.version === version) return last.summary;
    const summary = summarize(marks, rules);
    kept.set(subjectId, { version, summary });
    return summary;
  };
}
