// Spec 5.1: attendance numbers for one subject, and the overall percent.

/** Floating-point comparisons in section 5 use this tolerance. */
export const EPSILON = 1e-9;

export type MarkStatus = 'present' | 'absent' | 'cancelled';
/** 2 is a double class. Cancelled marks store 1, and their sessions don't count. */
export type Sessions = 1 | 2;

export interface MarkInput {
  status: MarkStatus;
  sessions: Sessions;
  /** Soft-deleted marks (4.4.2) are ignored. */
  deletedAt?: string | null;
}

export interface AttendanceRules {
  /** Integer 1 to 100 for stored subjects; 0 and 100 are handled as the formulas say. */
  targetPercent: number;
  lectureHours: number | null;
}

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
  lecturesLeft: number | null;
  mustAttend: number | null;
  /** Negative means the target can't be reached any more. */
  courseSkipsLeft: number | null;
  bestFinalPercent: number | null;
}

/** Turns -0 into 0, so results compare and print cleanly. */
function clean(value: number): number {
  return value + 0;
}

export function tally(marks: readonly MarkInput[]): Tally {
  let present = 0;
  let absent = 0;
  for (const mark of marks) {
    if (mark.deletedAt) continue;
    if (mark.status === 'present') present += mark.sessions;
    else if (mark.status === 'absent') absent += mark.sessions;
  }
  return { present, absent, held: present + absent };
}

export function attendancePercent(present: number, held: number): number {
  return held === 0 ? 0 : (present * 100) / held;
}

export function isOnTrack(present: number, held: number, targetPercent: number): boolean {
  return held === 0 || attendancePercent(present, held) + EPSILON >= targetPercent;
}

export function classesCanSkip(
  present: number,
  held: number,
  targetPercent: number,
): number | 'unlimited' {
  const t = targetPercent / 100;
  if (t <= 0) return 'unlimited';
  return clean(Math.max(0, Math.floor(present / t - held + EPSILON)));
}

export function classesNeeded(
  present: number,
  held: number,
  targetPercent: number,
): number | 'unreachable' {
  const t = targetPercent / 100;
  if (t <= 0 || isOnTrack(present, held, targetPercent)) return 0;
  if (t >= 1) return 'unreachable';
  return clean(Math.max(0, Math.ceil((t * held - present) / (1 - t) - EPSILON)));
}

interface Outlook {
  lecturesLeft: number | null;
  mustAttend: number | null;
  courseSkipsLeft: number | null;
  bestFinalPercent: number | null;
}

function courseOutlook(tallied: Tally, rules: AttendanceRules): Outlook {
  if (rules.lectureHours === null) {
    return { lecturesLeft: null, mustAttend: null, courseSkipsLeft: null, bestFinalPercent: null };
  }
  const t = rules.targetPercent / 100;
  const lecturesLeft = Math.max(0, rules.lectureHours - tallied.held);
  const total = tallied.held + lecturesLeft;
  const mustAttend = clean(Math.ceil(t * total - EPSILON));
  const stillToAttend = Math.max(0, mustAttend - tallied.present);
  return {
    lecturesLeft,
    mustAttend,
    courseSkipsLeft: lecturesLeft - stillToAttend,
    bestFinalPercent: total === 0 ? null : ((tallied.present + lecturesLeft) * 100) / total,
  };
}

/** Every number in the 5.1 table for one subject. */
export function summarize(marks: readonly MarkInput[], rules: AttendanceRules): AttendanceSummary {
  const tallied = tally(marks);
  const { present, held } = tallied;
  return {
    ...tallied,
    percent: attendancePercent(present, held),
    isOnTrack: isOnTrack(present, held, rules.targetPercent),
    classesCanSkip: classesCanSkip(present, held, rules.targetPercent),
    classesNeeded: classesNeeded(present, held, rules.targetPercent),
    ...courseOutlook(tallied, rules),
  };
}

export interface SubjectTally {
  present: number;
  held: number;
  archivedAt?: string | null;
}

/** Σ present × 100 / Σ held over active (not archived) subjects; 0 when nothing was held. */
export function overallPercent(subjects: readonly SubjectTally[]): number {
  let present = 0;
  let held = 0;
  for (const subject of subjects) {
    if (subject.archivedAt) continue;
    present += subject.present;
    held += subject.held;
  }
  return attendancePercent(present, held);
}
