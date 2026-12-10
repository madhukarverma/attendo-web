import { PROJECTION_MIN_HELD, projection, remainingFromTimetable } from './projection';
import { dlco, dsa, os, snapshot } from './test-snapshots';

describe('5.10 projection (INS-F-001)', () => {
  test('INS-F-001 with lecture hours, remaining is lecturesLeft (5.1 vector 15 / 5, 40 hours)', () => {
    const subject = snapshot({ present: 15, absent: 5, held: 20, percent: 75, lecturesLeft: 20 });
    const result = projection(subject, 99);
    expect(result).toMatchObject({ remaining: 20, source: 'lecture_hours', display: '75' });
    expect(result?.percent).toBeCloseTo(75, 9);
    expect(result?.belowTarget).toBe(false);
  });

  test('INS-F-001 below target adds "(below 75%)" (5.1 vector 10 / 10, 30 hours)', () => {
    const result = projection(dlco, null);
    expect(result).toMatchObject({ remaining: 10, source: 'lecture_hours', display: '50' });
    expect(result?.belowTarget).toBe(true);
  });

  test('INS-F-001 without lecture hours, remaining comes from the timetable', () => {
    const result = projection(os, 12);
    expect(result).toMatchObject({ remaining: 12, source: 'timetable', display: '70' });
    expect(result?.belowTarget).toBe(true);
  });

  test('INS-F-001 neither source known: the projection is hidden', () => {
    expect(projection(dsa, null)).toBeNull();
  });

  test('INS-F-001 hidden below 5 held sessions, shown from 5', () => {
    expect(PROJECTION_MIN_HELD).toBe(5);
    const four = snapshot({ present: 4, held: 4, percent: 100, lecturesLeft: 30 });
    const five = snapshot({ present: 5, held: 5, percent: 100, lecturesLeft: 30 });
    expect(projection(four, 10)).toBeNull();
    expect(projection(five, 10)?.display).toBe('100');
  });

  test('INS-F-001 Y uses the 5.1 list rule, so under target never shows as the target (D6)', () => {
    // 29 / 39 = 74.36%: rounds down to 74, never up to 75.
    const nearly = snapshot({ present: 29, absent: 10, held: 39, percent: (29 * 100) / 39 });
    expect(projection(nearly, 20)).toMatchObject({ display: '74', belowTarget: true });
    // 77 / 90 = 85.56% on track: rounds half-up to 86.
    const good = snapshot({ present: 77, absent: 13, held: 90, percent: (77 * 100) / 90 });
    expect(projection(good, 20)).toMatchObject({ display: '86', belowTarget: false });
  });

  test("INS-F-001 the target in the note is the subject's own", () => {
    const strict = snapshot({ targetPercent: 90, present: 34, absent: 6, held: 40, percent: 85 });
    expect(projection(strict, 10)?.belowTarget).toBe(true);
  });

  test('5.10 as specified, the projection equals the current percent (plan D12)', () => {
    for (const subject of [dsa, os, dlco]) {
      expect(projection(subject, 25)?.percent).toBeCloseTo(subject.percent, 9);
    }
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
