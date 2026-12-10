// Test fixtures: snapshots carrying the 5.1 numbers of the spec's own test vectors (target 75).
import type { AttendanceSnapshot } from './snapshot';

export function snapshot(overrides: Partial<AttendanceSnapshot> = {}): AttendanceSnapshot {
  return {
    subjectId: 'subject',
    name: 'Subject',
    targetPercent: 75,
    present: 0,
    absent: 0,
    cancelled: 0,
    held: 0,
    percent: 0,
    isOnTrack: true,
    classesCanSkip: 0,
    classesNeeded: 0,
    lecturesLeft: null,
    ...overrides,
  };
}

/** 5.1: present 34, absent 6 → 85.0, on track, can skip 5. */
export const dsa = snapshot({
  subjectId: 'dsa',
  name: 'DSA',
  present: 34,
  absent: 6,
  held: 40,
  percent: 85,
  classesCanSkip: 5,
});

/** 5.1: present 28, absent 12 → 70.0, below, needed 8. */
export const os = snapshot({
  subjectId: 'os',
  name: 'OS',
  present: 28,
  absent: 12,
  held: 40,
  percent: 70,
  isOnTrack: false,
  classesNeeded: 8,
});

/** 5.1: present 30, absent 10 → 75.0, on track, can skip 0. */
export const maths = snapshot({
  subjectId: 'maths',
  name: 'Maths',
  present: 30,
  absent: 10,
  held: 40,
  percent: 75,
});

/** 5.1: present 10, absent 10, lecture hours 30 → lecturesLeft 10, needed 20. */
export const dlco = snapshot({
  subjectId: 'dlco',
  name: 'DLCO',
  present: 10,
  absent: 10,
  held: 20,
  percent: 50,
  isOnTrack: false,
  classesNeeded: 20,
  lecturesLeft: 10,
});

/** 5.1: present 3, absent 1 at target 100 → needed unreachable. */
export const lab = snapshot({
  subjectId: 'lab',
  name: 'Python Lab',
  targetPercent: 100,
  present: 3,
  absent: 1,
  held: 4,
  percent: 75,
  isOnTrack: false,
  classesNeeded: 'unreachable',
});
