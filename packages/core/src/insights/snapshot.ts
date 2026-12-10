// The 5.1 attendance numbers that statistics and insights read (Stage 7 plan, clarification a).
// Stage 2's attendance module computes them; insights never recomputes 5.1, so there is one
// source for every formula. The screens build one snapshot per active subject.

export interface AttendanceSnapshot {
  readonly subjectId: string;
  readonly name: string;
  /** 1 to 100. */
  readonly targetPercent: number;
  /** Σ sessions of present marks. */
  readonly present: number;
  /** Σ sessions of absent marks. */
  readonly absent: number;
  /** Number of cancelled marks: "No class" on the overall card (plan clarification f). */
  readonly cancelled: number;
  /** present + absent. */
  readonly held: number;
  /** 5.1 percent: 0 when held is 0. */
  readonly percent: number;
  readonly isOnTrack: boolean;
  readonly classesCanSkip: number | 'unlimited';
  readonly classesNeeded: number | 'unreachable';
  /** Null when the subject has no lecture hours. */
  readonly lecturesLeft: number | null;
}

/** The 5.1 status line, as data. The words live in messages/en.json. */
export type AttendanceStatus =
  /** "Can miss N" */
  | { readonly kind: 'can_miss'; readonly count: number | 'unlimited' }
  /** "Don't miss the next class" */
  | { readonly kind: 'dont_miss' }
  /** "Attend the next N" */
  | { readonly kind: 'attend_next'; readonly count: number }
  /** "Target can't be reached" */
  | { readonly kind: 'unreachable' };

/** Spec 5.1 status line rules applied to a snapshot. */
export function attendanceStatus(snapshot: AttendanceSnapshot): AttendanceStatus {
  if (snapshot.isOnTrack) {
    return snapshot.classesCanSkip === 0
      ? { kind: 'dont_miss' }
      : { kind: 'can_miss', count: snapshot.classesCanSkip };
  }
  if (snapshot.classesNeeded === 'unreachable') {
    return { kind: 'unreachable' };
  }
  return { kind: 'attend_next', count: snapshot.classesNeeded };
}
