import { describe, expect, test } from 'vitest';
import { marks } from '../test-fixtures/marks';
import { attendanceTone, courseOutlook, displayPercent, statusLine } from './display';
import { summarize } from './summary';

const at75 = (present: number, absent: number, lectureHours: number | null = null) =>
  summarize(marks(present, absent), { targetPercent: 75, lectureHours });

describe('5.1 percent display', () => {
  test.each([
    [74.6, 74, 74.6],
    [74.96, 74, 74.9],
    [85.25, 85, 85.3],
  ])(
    '5.1 at a 75% target %s shows as %s in lists and %s on the subject page',
    (value, list, page) => {
      expect(displayPercent(value, 75, 0)).toBe(list);
      expect(displayPercent(value, 75, 1)).toBe(page);
    },
  );

  test('5.1 on track rounds half up', () => {
    expect(displayPercent(80.5, 75, 0)).toBe(81);
    expect(displayPercent(80.45, 75, 1)).toBe(80.5);
    expect(displayPercent(75, 75, 0)).toBe(75);
  });

  test('5.1 every count of up to 200 classes shows its exact percent', () => {
    const wrong: string[] = [];
    for (let held = 1; held <= 200; held += 1) {
      for (let present = 0; present <= held; present += 1) {
        // Whole numbers all the way: tenths of a percent, with half a tenth added on track.
        const onTrack = present * 100 >= 75 * held;
        const tenths = Math.floor((present * 2000 + (onTrack ? held : 0)) / (2 * held));
        const shown = displayPercent((present * 100) / held, 75, 1);
        if (shown !== tenths / 10)
          wrong.push(`${String(present)}/${String(held)}: ${String(shown)}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  test('5.1 under the target no percent ever shows as the target', () => {
    const wrong: string[] = [];
    for (let target = 1; target <= 100; target += 1) {
      for (let held = 1; held <= 200; held += 1) {
        // The most classes attended that still miss the target.
        const present = Math.ceil((target * held) / 100) - 1;
        const percent = (present * 100) / held;
        const shown = Math.max(
          displayPercent(percent, target, 0),
          displayPercent(percent, target, 1),
        );
        if (shown >= target) wrong.push(`${String(present)}/${String(held)} at ${String(target)}`);
      }
    }
    expect(wrong).toEqual([]);
  });
});

describe('5.1 status line', () => {
  test('5.1 on track: "Can miss 5"', () => {
    expect(statusLine(at75(34, 6))).toEqual({ kind: 'canMiss', count: 5 });
  });

  test('5.1 on track with 0 to spare, or nothing held yet: "Don\'t miss the next class"', () => {
    expect(statusLine(at75(30, 10))).toEqual({ kind: 'dontMissNext' });
    expect(statusLine(at75(0, 0))).toEqual({ kind: 'dontMissNext' });
  });

  test('5.1 below the target: "Attend the next 8"', () => {
    expect(statusLine(at75(28, 12))).toEqual({ kind: 'attendNext', count: 8 });
  });

  test('5.1 unreachable: "Target can\'t be reached"', () => {
    expect(statusLine(summarize(marks(3, 1), { targetPercent: 100, lectureHours: null }))).toEqual({
      kind: 'unreachable',
    });
  });

  test('5.1 at a target of 0 any class can be missed', () => {
    expect(statusLine(summarize(marks(5, 5), { targetPercent: 0, lectureHours: null }))).toEqual({
      kind: 'canMissAny',
    });
  });
});

describe('5.1 outlook', () => {
  test('5.1 skips left: "You can miss 5 of the 20 lectures left"', () => {
    expect(courseOutlook(at75(15, 5, 40), 75)).toEqual({ kind: 'canMiss', count: 5, left: 20 });
  });

  test('5.1 no skip left: "You can miss 0 of the 10 lectures left"', () => {
    expect(courseOutlook(at75(20, 10, 40), 75)).toEqual({ kind: 'canMiss', count: 0, left: 10 });
  });

  test('5.1 out of reach: "Even attending all 10 lectures left ends at 66.6%", rounded down', () => {
    expect(courseOutlook(at75(10, 10, 30), 75)).toEqual({
      kind: 'endsAt',
      left: 10,
      percent: 66.6,
    });
  });

  test('5.1 a course of 0 lectures: "You can miss 0 of the 0 lectures left"', () => {
    expect(courseOutlook(at75(0, 0, 0), 75)).toEqual({ kind: 'canMiss', count: 0, left: 0 });
  });

  test('5.1 no outlook without lecture hours', () => {
    expect(courseOutlook(at75(1, 0), 75)).toBeNull();
  });
});

describe('9.2 status meaning', () => {
  test('9.2 under the target is "below"', () => {
    expect(attendanceTone(at75(28, 12), 75)).toBe('below');
  });

  test('9.2 from the target to exactly 5 points over it is "close"', () => {
    expect(attendanceTone(at75(30, 10), 75)).toBe('close');
    expect(attendanceTone(at75(4, 1), 75)).toBe('close');
  });

  test('9.2 more than 5 points over the target is "on track"', () => {
    expect(attendanceTone(at75(81, 19), 75)).toBe('onTrack');
  });

  test('9.2 a subject with nothing held is on track, at any target', () => {
    expect(attendanceTone(at75(0, 0), 75)).toBe('onTrack');
    // Its percent of 0 is within 5 points of a target of 3.
    const summary = summarize([], { targetPercent: 3, lectureHours: null });
    expect(attendanceTone(summary, 3)).toBe('onTrack');
  });
});
