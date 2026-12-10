// STAT-F-001 overall card: present, absent, no class and held, with the 5.1 overall percent.
import type { AttendanceSnapshot } from './snapshot';

export interface OverallTally {
  readonly present: number;
  readonly absent: number;
  /** Cancelled marks (plan clarification f). */
  readonly noClass: number;
  readonly held: number;
  /** Spec 5.1 overallPercent: Σ present × 100 / Σ held; 0 when nothing is held. */
  readonly percent: number;
}

/** Sums the active (not archived) subjects' snapshots. */
export function overallTally(snapshots: readonly AttendanceSnapshot[]): OverallTally {
  let present = 0;
  let absent = 0;
  let noClass = 0;
  let held = 0;
  for (const snapshot of snapshots) {
    present += snapshot.present;
    absent += snapshot.absent;
    noClass += snapshot.cancelled;
    held += snapshot.held;
  }
  return { present, absent, noClass, held, percent: held === 0 ? 0 : (present * 100) / held };
}
