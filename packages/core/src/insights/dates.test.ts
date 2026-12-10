import { dayNumber, isoDate, isoWeekday, startOfIsoWeek } from './dates';

describe('5.10 ISO dates for the weekly trend', () => {
  test('5.10 day numbers round-trip', () => {
    expect(dayNumber('1970-01-01')).toBe(0);
    expect(dayNumber('2026-08-13')).toBe(20678);
    expect(isoDate(20711)).toBe('2026-09-15');
    expect(isoDate(dayNumber('2028-02-29'))).toBe('2028-02-29');
  });

  test('5.4 ISO weekdays run Monday = 1 to Sunday = 7', () => {
    expect(isoWeekday(dayNumber('2026-08-13'))).toBe(4); // Thursday, classes start
    expect(isoWeekday(dayNumber('2026-09-15'))).toBe(2); // Tuesday, the test clock
    expect(isoWeekday(dayNumber('2026-09-14'))).toBe(1);
    expect(isoWeekday(dayNumber('2026-09-20'))).toBe(7);
    expect(isoWeekday(dayNumber('1969-12-29'))).toBe(1); // before day 0
  });

  test('0.6 weeks start on Monday', () => {
    expect(isoDate(startOfIsoWeek(dayNumber('2026-08-13')))).toBe('2026-08-10');
    expect(isoDate(startOfIsoWeek(dayNumber('2026-09-14')))).toBe('2026-09-14');
    expect(isoDate(startOfIsoWeek(dayNumber('2026-09-20')))).toBe('2026-09-14');
  });

  test('5.10 anything that is not a real yyyy-mm-dd date is refused', () => {
    for (const bad of [
      '',
      '2026-9-15',
      '2026-02-30',
      '2026-13-01',
      '15-09-2026',
      '2026-09-15T00:00',
    ]) {
      expect(() => dayNumber(bad)).toThrow(RangeError);
    }
  });
});
