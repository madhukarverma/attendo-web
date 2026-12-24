// Spec 5.1: the attendance numbers of one subject, and the overall percent.

/** Section 5's floating-point tolerance: it keeps whole-number answers whole. */
export const EPSILON = 1e-9;

/** The `mark_status` enum; the app calls `cancelled` "No class". */
export type MarkStatus = 'present' | 'absent' | 'cancelled';

/** 2 is a double class (×2). */
export type Sessions = 1 | 2;

/** A mark as the numbers need it. The caller leaves out cleared (soft-deleted) ones. */
export interface Mark {
  status: MarkStatus;
  sessions: Sessions;
}

export interface AttendanceRules {
  /** A whole number from 1 to 100 for a stored subject; the formulas also define 0. */
  targetPercent: number;
  lectureHours: number | null;
}

/** Sessions, not marks: a double class counts twice, "No class" not at all. */
export interface Tally {
  present: number;
  absent: number;
  held: number;
}

export interface AttendanceSummary extends Tally {
  /** 0 when nothing was held. */
  percent: number;
  isOnTrack: boolean;
  classesCanSkip: number | 'unlimited';
  classesNeeded: number | 'unreachable';
  /** This and the three below are null without lecture hours. */
  lecturesLeft: number | null;
  mustAttend: number | null;
  /** Negative when the target can't be reached any more. */
  courseSkipsLeft: number | null;
  /** Also null when the course has no lectures at all. */
  bestFinalPercent: number | null;
}

export function tally(marks: readonly Mark[]): Tally {
  let present = 0;
  let absent = 0;
  for (const { status, sessions } of marks) {
    if (status === 'present') present += sessions;
    else if (status === 'absent') absent += sessions;
  }
  return { present, absent, held: present + absent };
}

function percentOf(present: number, held: number): number {
  return held === 0 ? 0 : (present * 100) / held;
}

/** Whether a percent reaches the target. */
export function reaches(percent: number, targetPercent: number): boolean {
  return percent + EPSILON >= targetPercent;
}

function classesCanSkip(present: number, held: number, t: number): number | 'unlimited' {
  if (t <= 0) return 'unlimited';
  return Math.max(0, Math.floor(present / t - held + EPSILON));
}

function classesNeeded(present: number, held: number, t: number): number | 'unreachable' {
  if (t >= 1) return 'unreachable';
  return Math.max(0, Math.ceil((t * held - present) / (1 - t) - EPSILON));
}

function courseNumbers(
  { present, held }: Tally,
  t: number,
  lectureHours: number | null,
): Pick<AttendanceSummary, 'lecturesLeft' | 'mustAttend' | 'courseSkipsLeft' | 'bestFinalPercent'> {
  if (lectureHours === null) {
    return { lecturesLeft: null, mustAttend: null, courseSkipsLeft: null, bestFinalPercent: null };
  }
  const lecturesLeft = Math.max(0, lectureHours - held);
  const total = held + lecturesLeft;
  const mustAttend = Math.max(0, Math.ceil(t * total - EPSILON));
  return {
    lecturesLeft,
    mustAttend,
    courseSkipsLeft: lecturesLeft - Math.max(0, mustAttend - present),
    bestFinalPercent: total === 0 ? null : percentOf(present + lecturesLeft, total),
  };
}

/** Every number of the 5.1 table for one subject. */
export function summarize(marks: readonly Mark[], rules: AttendanceRules): AttendanceSummary {
  const counted = tally(marks);
  const { present, held } = counted;
  const t = rules.targetPercent / 100;
  const percent = percentOf(present, held);
  const isOnTrack = held === 0 || reaches(percent, rules.targetPercent);
  return {
    ...counted,
    percent,
    isOnTrack,
    classesCanSkip: classesCanSkip(present, held, t),
    classesNeeded: isOnTrack ? 0 : classesNeeded(present, held, t),
    ...courseNumbers(counted, t, rules.lectureHours),
  };
}

export interface SubjectTally extends Pick<Tally, 'present' | 'held'> {
  archivedAt: string | null;
}

/**
 * The percent over all active subjects, 0 when nothing was held. Pass the current term's subjects:
 * a semester left behind in Settings must not count (Stage 2 clarification e).
 */
export function overallPercent(subjects: readonly SubjectTally[]): number {
  let present = 0;
  let held = 0;
  for (const subject of subjects) {
    if (subject.archivedAt !== null) continue;
    present += subject.present;
    held += subject.held;
  }
  return percentOf(present, held);
}
