// Spec 5.1 display rules and the 9.2 status meaning. Core returns structured values; the app
// turns them into ICU messages (4.7), so no sentence is built here.
import { EPSILON, type AttendanceSummary } from './summary';

/** 0 decimals in lists, 1 on the subject page. */
export type PercentPrecision = 0 | 1;

/**
 * The percent as shown. On track: rounded half-up at the precision. Below target: rounded down,
 * so a value under the target never shows as the target (74.96 at 75 shows "74" and "74.9").
 */
export function displayPercent(
  value: number,
  targetPercent: number,
  precision: PercentPrecision,
): number {
  const scale = 10 ** precision;
  const onTrack = value + EPSILON >= targetPercent;
  const scaled = value * scale;
  const rounded = onTrack ? Math.floor(scaled + 0.5 + EPSILON) : Math.floor(scaled + EPSILON);
  return rounded / scale;
}

/** Message keys under `attendance.status.*`, with their numbers. */
export type StatusLine =
  | { kind: 'canMiss'; count: number } // "Can miss {count}"
  | { kind: 'dontMissNext' } // "Don't miss the next class"
  | { kind: 'canMissAny' } // target 0 only, which a stored subject can't have
  | { kind: 'attendNext'; count: number } // "Attend the next {count}"
  | { kind: 'unreachable' }; // "Target can't be reached"

export function statusLine(
  summary: Pick<AttendanceSummary, 'isOnTrack' | 'classesCanSkip' | 'classesNeeded'>,
): StatusLine {
  if (summary.isOnTrack) {
    if (summary.classesCanSkip === 'unlimited') return { kind: 'canMissAny' };
    if (summary.classesCanSkip === 0) return { kind: 'dontMissNext' };
    return { kind: 'canMiss', count: summary.classesCanSkip };
  }
  if (summary.classesNeeded === 'unreachable') return { kind: 'unreachable' };
  return { kind: 'attendNext', count: summary.classesNeeded };
}

/** Message keys under `attendance.outlook.*` (subject page, when lecture hours are set). */
export type CourseOutlook =
  | { kind: 'canMissOfLeft'; count: number; left: number } // "You can miss {count} of the {left} lectures left"
  | { kind: 'endsAt'; left: number; percent: number }; // "Even attending all {left} lectures left ends at {percent}%"

export function courseOutlook(
  summary: Pick<AttendanceSummary, 'lecturesLeft' | 'courseSkipsLeft' | 'bestFinalPercent'>,
  targetPercent: number,
): CourseOutlook | null {
  const { lecturesLeft, courseSkipsLeft, bestFinalPercent } = summary;
  if (lecturesLeft === null || courseSkipsLeft === null) return null;
  if (courseSkipsLeft >= 0 || bestFinalPercent === null) {
    return { kind: 'canMissOfLeft', count: Math.max(0, courseSkipsLeft), left: lecturesLeft };
  }
  return {
    kind: 'endsAt',
    left: lecturesLeft,
    percent: displayPercent(bestFinalPercent, targetPercent, 1),
  };
}

/** How close a subject is to its target, by 9.2: the colour, icon and label it shows. */
export type AttendanceTone = 'onTrack' | 'close' | 'below';

const CLOSE_WITHIN_POINTS = 5;

/** Below when off track; close when on track but within 5 points of the target. */
export function attendanceTone(
  summary: Pick<AttendanceSummary, 'held' | 'percent' | 'isOnTrack'>,
  targetPercent: number,
): AttendanceTone {
  if (!summary.isOnTrack) return 'below';
  if (summary.held > 0 && summary.percent - targetPercent <= CLOSE_WITHIN_POINTS + EPSILON) {
    return 'close';
  }
  return 'onTrack';
}
