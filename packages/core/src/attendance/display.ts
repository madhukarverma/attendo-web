// How 5.1's numbers read, and what they mean by 9.2. The result is a kind with its numbers; the
// app turns it into a sentence (4.7).
import { EPSILON, reaches, type AttendanceSummary } from './summary';

/** 0 decimals in lists, 1 on the subject page. */
export type PercentDecimals = 0 | 1;

/**
 * The percent to show. On track it is rounded half up; below the target it is rounded down, so a
 * percent under the target never shows as the target (74.96 at 75 shows as 74 or 74.9).
 */
export function displayPercent(
  percent: number,
  targetPercent: number,
  decimals: PercentDecimals,
): number {
  const scale = 10 ** decimals;
  const half = reaches(percent, targetPercent) ? 0.5 : 0;
  return Math.floor(percent * scale + half) / scale;
}

export type StatusLine =
  /** "Can miss {count}" */
  | { kind: 'canMiss'; count: number }
  /** Any class can be missed: only at a target of 0, which no stored subject has. */
  | { kind: 'canMissAny' }
  /** "Don't miss the next class" */
  | { kind: 'dontMissNext' }
  /** "Attend the next {count}" */
  | { kind: 'attendNext'; count: number }
  /** "Target can't be reached" */
  | { kind: 'unreachable' };

export function statusLine({
  isOnTrack,
  classesCanSkip,
  classesNeeded,
}: Pick<AttendanceSummary, 'isOnTrack' | 'classesCanSkip' | 'classesNeeded'>): StatusLine {
  if (isOnTrack) {
    if (classesCanSkip === 'unlimited') return { kind: 'canMissAny' };
    if (classesCanSkip === 0) return { kind: 'dontMissNext' };
    return { kind: 'canMiss', count: classesCanSkip };
  }
  if (classesNeeded === 'unreachable') return { kind: 'unreachable' };
  return { kind: 'attendNext', count: classesNeeded };
}

export type CourseOutlook =
  /** "You can miss {count} of the {left} lectures left" */
  | { kind: 'canMiss'; count: number; left: number }
  /** "Even attending all {left} lectures left ends at {percent}%" */
  | { kind: 'endsAt'; left: number; percent: number };

/** The subject page's outlook; null without lecture hours. */
export function courseOutlook(
  {
    lecturesLeft,
    courseSkipsLeft,
    bestFinalPercent,
  }: Pick<AttendanceSummary, 'lecturesLeft' | 'courseSkipsLeft' | 'bestFinalPercent'>,
  targetPercent: number,
): CourseOutlook | null {
  if (lecturesLeft === null || courseSkipsLeft === null) return null;
  // Only a course without a single lecture has no best percent, and that one can't fall short.
  if (courseSkipsLeft < 0 && bestFinalPercent !== null) {
    const percent = displayPercent(bestFinalPercent, targetPercent, 1);
    return { kind: 'endsAt', left: lecturesLeft, percent };
  }
  return { kind: 'canMiss', count: courseSkipsLeft, left: lecturesLeft };
}

/** What a subject's attendance means by 9.2: its colour, its icon and its label. */
export type AttendanceTone = 'onTrack' | 'close' | 'below';

/** "Within 5 points of the target" includes exactly 5 (Stage 2 clarification c). */
const CLOSE_POINTS = 5;

/** A subject with nothing held is on track, though its percent is 0. */
export function attendanceTone(
  { held, percent, isOnTrack }: Pick<AttendanceSummary, 'held' | 'percent' | 'isOnTrack'>,
  targetPercent: number,
): AttendanceTone {
  if (!isOnTrack) return 'below';
  return held > 0 && percent - targetPercent <= CLOSE_POINTS + EPSILON ? 'close' : 'onTrack';
}
