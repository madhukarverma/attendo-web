import { describe, expect, test } from 'vitest';
import { attendanceTone, courseOutlook, displayPercent, statusLine } from './display';
import { summarize, type MarkInput } from './summary';

function marks(present: number, absent: number): MarkInput[] {
  return [
    ...Array.from({ length: present }, () => ({
      status: 'present' as const,
      sessions: 1 as const,
    })),
    ...Array.from({ length: absent }, () => ({ status: 'absent' as const, sessions: 1 as const })),
  ];
}

describe('5.1 percent display (examples at a 75% target, verbatim)', () => {
  test.each([
    [74.6, 74, 74.6],
    [74.96, 74, 74.9],
    [85.25, 85, 85.3],
  ])('5.1 %s shows %s in lists and %s on the subject page', (value, list, page) => {
    expect(displayPercent(value, 75, 0)).toBe(list);
    expect(displayPercent(value, 75, 1)).toBe(page);
  });

  test('5.1 a value under the target never displays as the target', () => {
    expect(displayPercent(74.99, 75, 0)).toBe(74);
    expect(displayPercent(74.99, 75, 1)).toBe(74.9);
  });

  test('5.1 on track rounds half-up', () => {
    expect(displayPercent(80.5, 75, 0)).toBe(81);
    expect(displayPercent(75, 75, 0)).toBe(75);
    expect(displayPercent(0, 75, 1)).toBe(0);
  });

  test('5.1 floating-point noise does not push a value down a step', () => {
    // 74.6 × 10 is not exactly 746 in binary.
    expect(displayPercent((373 * 100) / 500, 75, 1)).toBe(74.6);
  });
});

describe('5.1 status line', () => {
  test('5.1 on track: "Can miss N"', () => {
    expect(statusLine(summarize(marks(34, 6), { targetPercent: 75, lectureHours: null }))).toEqual({
      kind: 'canMiss',
      count: 5,
    });
  });

  test('5.1 on track with N = 0: "Don\'t miss the next class"', () => {
    expect(statusLine(summarize(marks(30, 10), { targetPercent: 75, lectureHours: null }))).toEqual(
      {
        kind: 'dontMissNext',
      },
    );
  });

  test('5.1 nothing held yet: "Don\'t miss the next class"', () => {
    expect(statusLine(summarize([], { targetPercent: 75, lectureHours: null }))).toEqual({
      kind: 'dontMissNext',
    });
  });

  test('5.1 below target: "Attend the next N"', () => {
    expect(statusLine(summarize(marks(28, 12), { targetPercent: 75, lectureHours: null }))).toEqual(
      {
        kind: 'attendNext',
        count: 8,
      },
    );
  });

  test('5.1 unreachable: "Target can\'t be reached"', () => {
    expect(statusLine(summarize(marks(3, 1), { targetPercent: 100, lectureHours: null }))).toEqual({
      kind: 'unreachable',
    });
  });

  test('5.1 target 0 can miss any class', () => {
    expect(statusLine(summarize(marks(5, 5), { targetPercent: 0, lectureHours: null }))).toEqual({
      kind: 'canMissAny',
    });
  });
});

describe('5.1 outlook (subject page)', () => {
  test('5.1 no lecture hours: no outlook', () => {
    expect(
      courseOutlook(summarize(marks(1, 0), { targetPercent: 75, lectureHours: null }), 75),
    ).toBe(null);
  });

  test('5.1 skips left ≥ 0: "You can miss N of the X lectures left"', () => {
    const s = summarize(marks(15, 5), { targetPercent: 75, lectureHours: 40 });
    expect(courseOutlook(s, 75)).toEqual({ kind: 'canMissOfLeft', count: 5, left: 20 });
  });

  test('5.1 skips left < 0: "Even attending all X lectures left ends at Y%", Y rounded down', () => {
    const s = summarize(marks(10, 10), { targetPercent: 75, lectureHours: 30 });
    expect(courseOutlook(s, 75)).toEqual({ kind: 'endsAt', left: 10, percent: 66.6 });
  });

  test('5.1 never shows a negative count when there is no final percent', () => {
    expect(
      courseOutlook({ lecturesLeft: 0, courseSkipsLeft: -1, bestFinalPercent: null }, 75),
    ).toEqual({ kind: 'canMissOfLeft', count: 0, left: 0 });
  });
});

describe('9.2 status tone (colour, icon and label)', () => {
  const rules = { targetPercent: 75, lectureHours: null };

  test('9.2 below target is "below"', () => {
    expect(attendanceTone(summarize(marks(28, 12), rules), 75)).toBe('below');
  });

  test('9.2 on track within 5 points of the target is "close"', () => {
    expect(attendanceTone(summarize(marks(30, 10), rules), 75)).toBe('close');
    expect(attendanceTone(summarize(marks(4, 1), rules), 75)).toBe('close'); // exactly 80
  });

  test('9.2 more than 5 points above the target is "on track"', () => {
    expect(attendanceTone(summarize(marks(34, 6), rules), 75)).toBe('onTrack');
  });

  test('9.2 a subject with nothing held is on track', () => {
    expect(attendanceTone(summarize([], rules), 75)).toBe('onTrack');
  });
});
