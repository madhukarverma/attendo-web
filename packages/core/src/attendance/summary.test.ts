import { describe, expect, test } from 'vitest';
import { marks } from '../test-fixtures/marks';
import { overallPercent, summarize, tally } from './summary';

/** A target without lecture hours. */
const target = (targetPercent: number) => ({ targetPercent, lectureHours: null });

describe('5.1 test vectors (target 75 unless stated)', () => {
  test.each([
    { present: 34, absent: 6, percent: 85, isOnTrack: true, classesCanSkip: 5, classesNeeded: 0 },
    { present: 28, absent: 12, percent: 70, isOnTrack: false, classesCanSkip: 0, classesNeeded: 8 },
    { present: 30, absent: 10, percent: 75, isOnTrack: true, classesCanSkip: 0, classesNeeded: 0 },
    { present: 0, absent: 0, percent: 0, isOnTrack: true, classesCanSkip: 0, classesNeeded: 0 },
  ])(
    '5.1 $present present, $absent absent: percent $percent, can skip $classesCanSkip, needed $classesNeeded',
    ({ present, absent, percent, ...expected }) => {
      const summary = summarize(marks(present, absent), target(75));
      expect(summary.percent).toBeCloseTo(percent, 9);
      expect(summary).toMatchObject(expected);
    },
  );

  test('5.1 3 present, 1 absent, target 100: needed unreachable', () => {
    expect(summarize(marks(3, 1), target(100)).classesNeeded).toBe('unreachable');
  });

  test('5.1 5 present, 5 absent, target 0: can skip unlimited, needed 0', () => {
    expect(summarize(marks(5, 5), target(0))).toMatchObject({
      classesCanSkip: 'unlimited',
      classesNeeded: 0,
    });
  });

  test('5.1 15 present, 5 absent, 40 lecture hours: 20 left, skips left 5, best 87.5', () => {
    const summary = summarize(marks(15, 5), { targetPercent: 75, lectureHours: 40 });
    expect(summary).toMatchObject({ lecturesLeft: 20, courseSkipsLeft: 5 });
    expect(summary.bestFinalPercent).toBeCloseTo(87.5, 9);
  });

  test('5.1 10 present, 10 absent, 30 lecture hours: 10 left, must attend 23, skips left -3, best 66.67', () => {
    const summary = summarize(marks(10, 10), { targetPercent: 75, lectureHours: 30 });
    expect(summary).toMatchObject({ lecturesLeft: 10, mustAttend: 23, courseSkipsLeft: -3 });
    expect(summary.bestFinalPercent).toBeCloseTo(66.67, 2);
  });
});

describe('5.1 what counts', () => {
  test('5.1 a double class adds 2 to present or absent, and 2 to held', () => {
    expect(tally([{ status: 'present', sessions: 2 }])).toEqual({ present: 2, absent: 0, held: 2 });
    expect(tally([{ status: 'absent', sessions: 2 }])).toEqual({ present: 0, absent: 2, held: 2 });
  });

  test('5.1 "No class" is not held', () => {
    expect(tally([{ status: 'cancelled', sessions: 1 }, ...marks(1, 0)])).toEqual({
      present: 1,
      absent: 0,
      held: 1,
    });
  });
});

describe('5.1 formulas at their edges', () => {
  /** The first count, from 0 up, that is enough. */
  const firstCount = (isEnough: (count: number) => boolean) => {
    let count = 0;
    while (!isEnough(count)) count += 1;
    return count;
  };

  // Counted one class at a time in whole numbers, so that no rounding can hide a mistake.
  test('5.1 can skip and needed are exact for every target and up to 40 classes held', () => {
    const wrong: string[] = [];
    for (let percent = 1; percent <= 100; percent += 1) {
      const reached = (present: number, held: number) => present * 100 >= percent * held;
      for (let held = 0; held <= 40; held += 1) {
        for (let present = 0; present <= held; present += 1) {
          const onTrack = reached(present, held);
          const skip = firstCount((count) => !reached(present, held + count + 1));
          const attend = () => firstCount((count) => reached(present + count, held + count));
          const needed = percent === 100 && !onTrack ? 'unreachable' : attend();
          const summary = summarize(marks(present, held - present), target(percent));
          const exact = [onTrack, skip, needed].join();
          const got = [summary.isOnTrack, summary.classesCanSkip, summary.classesNeeded].join();
          if (got !== exact) {
            wrong.push(`${String(present)} of ${String(held)} at ${String(percent)}: ${got}`);
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  test('5.1 without EPSILON these whole-number answers would be one off', () => {
    // 7 / 0.07 - 7 is 92.99999999999999.
    expect(summarize(marks(7, 0), target(7)).classesCanSkip).toBe(93);
    // 0.05 × 19 / 0.95 is 1.0000000000000002.
    expect(summarize(marks(0, 19), target(5)).classesNeeded).toBe(1);
    // 0.07 × 100 is 7.000000000000001.
    expect(summarize([], { targetPercent: 7, lectureHours: 100 }).mustAttend).toBe(7);
  });

  test('5.1 at target 100 nothing can be skipped, and nothing is needed while all were attended', () => {
    expect(summarize(marks(4, 0), target(100))).toMatchObject({
      classesCanSkip: 0,
      classesNeeded: 0,
    });
  });

  test('5.1 without lecture hours the numbers about the course are null', () => {
    expect(summarize(marks(1, 0), target(75))).toMatchObject({
      lecturesLeft: null,
      mustAttend: null,
      courseSkipsLeft: null,
      bestFinalPercent: null,
    });
  });

  test('5.1 more classes held than planned leaves 0 lectures, not fewer', () => {
    expect(summarize(marks(45, 0), { targetPercent: 75, lectureHours: 40 })).toMatchObject({
      lecturesLeft: 0,
      courseSkipsLeft: 0,
      bestFinalPercent: 100,
    });
  });

  test('5.1 at target 0 every lecture left can be missed', () => {
    expect(summarize([], { targetPercent: 0, lectureHours: 10 })).toMatchObject({
      lecturesLeft: 10,
      mustAttend: 0,
      courseSkipsLeft: 10,
      bestFinalPercent: 100,
    });
  });

  test('5.1 a course of 0 lectures has no best final percent', () => {
    expect(summarize([], { targetPercent: 75, lectureHours: 0 })).toMatchObject({
      lecturesLeft: 0,
      mustAttend: 0,
      courseSkipsLeft: 0,
      bestFinalPercent: null,
    });
  });
});

describe('5.1 overall percent', () => {
  test('5.1 adds up present and held over the active subjects, not the archived ones', () => {
    const percent = overallPercent([
      { present: 30, held: 40, archivedAt: null },
      { present: 10, held: 10, archivedAt: null },
      { present: 0, held: 50, archivedAt: '2026-09-01T00:00:00Z' },
    ]);
    expect(percent).toBeCloseTo(80, 9);
  });

  test('5.1 is 0 when nothing was held', () => {
    expect(overallPercent([])).toBe(0);
    expect(overallPercent([{ present: 0, held: 0, archivedAt: null }])).toBe(0);
  });
});
