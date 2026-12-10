import {
  PROJECTION_MIN_HELD,
  RECENT_WEEKS,
  projection,
  recentSample,
  remainingFromTimetable,
} from './projection';
import type { TrendMark } from './trend';
import { dlco, dsa, os, snapshot } from './test-snapshots';

describe('5.10 projection (INS-F-001)', () => {
  test('INS-F-001 with lecture hours, remaining is lecturesLeft (5.1 vector 15 / 5, 40 hours)', () => {
    const subject = snapshot({ present: 15, absent: 5, held: 20, percent: 75, lecturesLeft: 20 });
    const result = projection(subject, 99, null);
    expect(result).toMatchObject({ remaining: 20, source: 'lecture_hours', display: '75' });
    expect(result?.percent).toBeCloseTo(75, 9);
    expect(result?.belowTarget).toBe(false);
  });

  test('INS-F-001 below target adds "(below 75%)" (5.1 vector 10 / 10, 30 hours)', () => {
    const result = projection(dlco, null, null);
    expect(result).toMatchObject({ remaining: 10, source: 'lecture_hours', display: '50' });
    expect(result?.belowTarget).toBe(true);
  });

  test('INS-F-001 without lecture hours, remaining comes from the timetable', () => {
    const result = projection(os, 12, null);
    expect(result).toMatchObject({ remaining: 12, source: 'timetable', display: '70' });
    expect(result?.belowTarget).toBe(true);
  });

  test('INS-F-001 neither source known: the projection is hidden', () => {
    expect(projection(dsa, null, null)).toBeNull();
  });

  test('INS-F-001 hidden below 5 held sessions, shown from 5', () => {
    expect(PROJECTION_MIN_HELD).toBe(5);
    const four = snapshot({ present: 4, held: 4, percent: 100, lecturesLeft: 30 });
    const five = snapshot({ present: 5, held: 5, percent: 100, lecturesLeft: 30 });
    expect(projection(four, 10, null)).toBeNull();
    expect(projection(five, 10, null)?.display).toBe('100');
  });

  test('INS-F-001 Y uses the 5.1 list rule, so under target never shows as the target (D6)', () => {
    // 29 / 39 = 74.36%: rounds down to 74, never up to 75.
    const nearly = snapshot({ present: 29, absent: 10, held: 39, percent: (29 * 100) / 39 });
    expect(projection(nearly, 20, null)).toMatchObject({ display: '74', belowTarget: true });
    // 77 / 90 = 85.56% on track: rounds half-up to 86.
    const good = snapshot({ present: 77, absent: 13, held: 90, percent: (77 * 100) / 90 });
    expect(projection(good, 20, null)).toMatchObject({ display: '86', belowTarget: false });
  });

  test("INS-F-001 the target in the note is the subject's own", () => {
    const strict = snapshot({ targetPercent: 90, present: 34, absent: 6, held: 40, percent: 85 });
    expect(projection(strict, 10, null)?.belowTarget).toBe(true);
  });

  test('INS-F-001 r comes from the last 4 weeks when they hold 5 or more sessions (plan D12)', () => {
    // OS is at 28 / 40 = 70%, but the student has attended all 10 sessions lately.
    // r = 1, so (28 + 20) / (40 + 20) = 80%.
    const recovering = projection(os, 20, { present: 10, held: 10 });
    expect(recovering).toMatchObject({ rateFrom: 'recent', display: '80', belowTarget: false });
    expect(recovering?.percent).toBeCloseTo(80, 9);
  });

  test('INS-F-001 a recent slide warns a subject that is on track today (plan D12)', () => {
    // DSA is at 34 / 40 = 85%, but only 2 of the last 8 sessions were attended.
    // r = 0.25, so (34 + 5) / (40 + 20) = 65%, below the 75% target.
    const slipping = projection(dsa, 20, { present: 2, held: 8 });
    expect(slipping).toMatchObject({ rateFrom: 'recent', display: '65', belowTarget: true });
  });

  test('INS-F-001 under 5 recent sessions, r is the term rate, so Y is the current percent', () => {
    for (const subject of [dsa, os, dlco]) {
      const fewRecent = projection(subject, 25, { present: 0, held: 4 });
      expect(fewRecent?.rateFrom).toBe('term');
      expect(fewRecent?.percent).toBeCloseTo(subject.percent, 9);
      expect(projection(subject, 25, null)?.rateFrom).toBe('term');
    }
  });
});

describe('5.10 recent sample (plan D12)', () => {
  // The test clock is Tuesday 15 Sep 2026, so the last 4 ISO weeks start on Monday 24 Aug.
  const marks: TrendMark[] = [
    { date: '2026-08-23', status: 'present', sessions: 1 }, // Sunday before the window
    { date: '2026-08-24', status: 'absent', sessions: 1 },
    { date: '2026-09-01', status: 'cancelled', sessions: 1 },
    { date: '2026-09-08', status: 'present', sessions: 2 },
    { date: '2026-09-15', status: 'present', sessions: 1 },
    { date: '2026-09-16', status: 'present', sessions: 1 }, // after today
  ];

  test('INS-F-001 counts the current ISO week and the 3 before it, up to today', () => {
    expect(RECENT_WEEKS).toBe(4);
    expect(recentSample(marks, '2026-09-15')).toEqual({ present: 3, held: 4 });
  });

  test('INS-F-001 on a Monday the window still starts 3 Mondays back', () => {
    expect(recentSample(marks, '2026-09-14')).toEqual({ present: 2, held: 3 });
  });

  test('INS-F-001 no marks give an empty sample', () => {
    expect(recentSample([], '2026-09-15')).toEqual({ present: 0, held: 0 });
  });
});

describe('5.10 remaining sessions from the timetable', () => {
  // Friday 20 Nov 2026; classes end on Wednesday 25 Nov. Saturday and Sunday aren't class days,
  // and Wednesday 25 Nov is made a holiday.
  const today = '2026-11-20';
  const classesEnd = '2026-11-25';
  const notClassDays = new Set(['2026-11-21', '2026-11-22', '2026-11-25']);
  const isClassDay = (date: string) => !notClassDays.has(date);
  const slots = [{ weekday: 1 }, { weekday: 1 }, { weekday: 3 }, { weekday: 6 }];

  test('INS-F-001 counts the slots on class days from tomorrow to classes_end', () => {
    expect(remainingFromTimetable(slots, today, classesEnd, isClassDay)).toBe(2);
    expect(remainingFromTimetable(slots, today, classesEnd, () => true)).toBe(4);
  });

  test('INS-F-001 today is never counted', () => {
    expect(remainingFromTimetable([{ weekday: 5 }], today, classesEnd, () => true)).toBe(0);
  });

  test('INS-F-001 after classes end nothing remains, and no classes_end means unknown', () => {
    expect(remainingFromTimetable(slots, '2026-11-25', classesEnd, () => true)).toBe(0);
    expect(remainingFromTimetable(slots, today, null, () => true)).toBeNull();
  });
});
