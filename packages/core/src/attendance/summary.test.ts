import { describe, expect, test } from 'vitest';
import {
  attendancePercent,
  classesCanSkip,
  classesNeeded,
  overallPercent,
  summarize,
  tally,
  type MarkInput,
} from './summary';

/** `present` single present marks and `absent` single absent marks. */
function marks(present: number, absent: number): MarkInput[] {
  return [
    ...Array.from({ length: present }, () => ({
      status: 'present' as const,
      sessions: 1 as const,
    })),
    ...Array.from({ length: absent }, () => ({ status: 'absent' as const, sessions: 1 as const })),
  ];
}

const target75 = { targetPercent: 75, lectureHours: null };

describe('5.1 test vectors (verbatim, target 75 unless stated)', () => {
  test('5.1 34 present, 6 absent: percent 85.0, on track, can skip 5, needed 0', () => {
    const s = summarize(marks(34, 6), target75);
    expect(s.percent).toBeCloseTo(85.0, 9);
    expect(s.isOnTrack).toBe(true);
    expect(s.classesCanSkip).toBe(5);
    expect(s.classesNeeded).toBe(0);
  });

  test('5.1 28 present, 12 absent: percent 70.0, off track, can skip 0, needed 8', () => {
    const s = summarize(marks(28, 12), target75);
    expect(s.percent).toBeCloseTo(70.0, 9);
    expect(s.isOnTrack).toBe(false);
    expect(s.classesCanSkip).toBe(0);
    expect(s.classesNeeded).toBe(8);
  });

  test('5.1 30 present, 10 absent: percent 75.0, on track, can skip 0, needed 0', () => {
    const s = summarize(marks(30, 10), target75);
    expect(s.percent).toBeCloseTo(75.0, 9);
    expect(s.isOnTrack).toBe(true);
    expect(s.classesCanSkip).toBe(0);
    expect(s.classesNeeded).toBe(0);
  });

  test('5.1 0 present, 0 absent: percent 0, on track, can skip 0, needed 0', () => {
    const s = summarize([], target75);
    expect(s.percent).toBe(0);
    expect(s.isOnTrack).toBe(true);
    expect(s.classesCanSkip).toBe(0);
    expect(s.classesNeeded).toBe(0);
  });

  test('5.1 3 present, 1 absent at target 100: needed is unreachable', () => {
    const s = summarize(marks(3, 1), { targetPercent: 100, lectureHours: null });
    expect(s.isOnTrack).toBe(false);
    expect(s.classesNeeded).toBe('unreachable');
  });

  test('5.1 5 present, 5 absent at target 0: can skip unlimited, needed 0', () => {
    const s = summarize(marks(5, 5), { targetPercent: 0, lectureHours: null });
    expect(s.classesCanSkip).toBe('unlimited');
    expect(s.classesNeeded).toBe(0);
  });

  test('5.1 15 present, 5 absent, lecture hours 40: 20 left, can skip 5, best 87.5', () => {
    const s = summarize(marks(15, 5), { targetPercent: 75, lectureHours: 40 });
    expect(s.lecturesLeft).toBe(20);
    expect(s.courseSkipsLeft).toBe(5);
    expect(s.bestFinalPercent).toBeCloseTo(87.5, 9);
  });

  test('5.1 10 present, 10 absent, lecture hours 30: 10 left, must attend 23, skips -3, best 66.67', () => {
    const s = summarize(marks(10, 10), { targetPercent: 75, lectureHours: 30 });
    expect(s.lecturesLeft).toBe(10);
    expect(s.mustAttend).toBe(23);
    expect(s.courseSkipsLeft).toBe(-3);
    expect(s.bestFinalPercent).toBeCloseTo(66.67, 2);
  });
});

describe('5.1 tally', () => {
  test('5.1 a double class present adds 2 to present and 2 to held', () => {
    expect(tally([{ status: 'present', sessions: 2 }])).toEqual({ present: 2, absent: 0, held: 2 });
  });

  test('5.1 a double class absent adds 2 to absent and 2 to held', () => {
    expect(tally([{ status: 'absent', sessions: 2 }])).toEqual({ present: 0, absent: 2, held: 2 });
  });

  test('5.1 cancelled marks are not held', () => {
    expect(tally([{ status: 'cancelled', sessions: 1 }, ...marks(1, 0)])).toEqual({
      present: 1,
      absent: 0,
      held: 1,
    });
  });

  test('4.4.2 soft-deleted marks are ignored', () => {
    const deleted: MarkInput = {
      status: 'present',
      sessions: 1,
      deletedAt: '2026-09-15T09:00:00Z',
    };
    expect(tally([deleted, { status: 'absent', sessions: 1, deletedAt: null }])).toEqual({
      present: 0,
      absent: 1,
      held: 1,
    });
  });
});

describe('5.1 formulas at the edges', () => {
  test('5.1 percent is 0 when nothing was held', () => {
    expect(attendancePercent(0, 0)).toBe(0);
  });

  test('5.1 can skip at target 100 is 0, never negative', () => {
    expect(classesCanSkip(3, 4, 100)).toBe(0);
    expect(classesCanSkip(4, 4, 100)).toBe(0);
  });

  test('5.1 needed at target 100 is 0 while every class was attended', () => {
    expect(classesNeeded(4, 4, 100)).toBe(0);
  });

  test('5.1 EPSILON keeps whole-number answers whole despite floating-point error', () => {
    // Without EPSILON: 7 / 0.07 - 7 = 92.99999999999999 floors to 92.
    expect(classesCanSkip(7, 7, 7)).toBe(93);
    // Without EPSILON: (0.05 × 19 - 0) / 0.95 = 1.0000000000000002 rounds up to 2.
    expect(classesNeeded(0, 19, 5)).toBe(1);
    // Without EPSILON: 0.07 × 100 = 7.000000000000001 rounds up to 8.
    expect(summarize([], { targetPercent: 7, lectureHours: 100 }).mustAttend).toBe(7);
  });

  test('5.1 no lecture hours leaves the course outlook null', () => {
    const s = summarize(marks(1, 0), target75);
    expect(s).toMatchObject({
      lecturesLeft: null,
      mustAttend: null,
      courseSkipsLeft: null,
      bestFinalPercent: null,
    });
  });

  test('5.1 lectures left never goes below 0 when more classes were held than planned', () => {
    const s = summarize(marks(45, 0), { targetPercent: 75, lectureHours: 40 });
    expect(s.lecturesLeft).toBe(0);
    expect(s.courseSkipsLeft).toBe(0);
    expect(s.bestFinalPercent).toBeCloseTo(100, 9);
  });

  test('5.1 best final percent is null when the total is 0', () => {
    const s = summarize([], { targetPercent: 75, lectureHours: 0 });
    expect(s.lecturesLeft).toBe(0);
    expect(s.mustAttend).toBe(0);
    expect(s.courseSkipsLeft).toBe(0);
    expect(s.bestFinalPercent).toBeNull();
  });

  test('5.1 must attend at target 0 is 0, not -0', () => {
    const s = summarize([], { targetPercent: 0, lectureHours: 10 });
    expect(Object.is(s.mustAttend, 0)).toBe(true);
    expect(s.courseSkipsLeft).toBe(10);
  });
});

describe('5.1 overall percent', () => {
  test('5.1 sums present and held over active subjects only', () => {
    const percent = overallPercent([
      { present: 30, held: 40 },
      { present: 10, held: 10, archivedAt: null },
      { present: 0, held: 50, archivedAt: '2026-09-01T00:00:00Z' },
    ]);
    expect(percent).toBeCloseTo(80, 9);
  });

  test('5.1 is 0 when nothing was held', () => {
    expect(overallPercent([])).toBe(0);
    expect(overallPercent([{ present: 0, held: 0 }])).toBe(0);
  });
});
