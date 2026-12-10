import { describe, expect, it } from 'vitest';
import {
  addDays,
  daysBetween,
  eachDate,
  fromEpochDay,
  isIsoDate,
  isWithin,
  isoWeekday,
  maxDate,
  minDate,
  toEpochDay,
} from './iso-date';

describe('ISO dates', () => {
  it('accepts only real yyyy-MM-dd dates', () => {
    expect(isIsoDate('2026-09-15')).toBe(true);
    expect(isIsoDate('2028-02-29')).toBe(true);
    expect(isIsoDate('2027-02-29')).toBe(false);
    expect(isIsoDate('2026-13-01')).toBe(false);
    expect(isIsoDate('2026-9-15')).toBe(false);
    expect(isIsoDate('15-09-2026')).toBe(false);
    expect(() => toEpochDay('2026-02-30')).toThrow(RangeError);
  });

  it('adds days across months, years and before 1970', () => {
    expect(addDays('2026-12-17', 1)).toBe('2026-12-18');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-04', -14)).toBe('2026-12-21');
    expect(addDays('1970-01-01', -1)).toBe('1969-12-31');
    expect(fromEpochDay(toEpochDay('2026-09-15'))).toBe('2026-09-15');
    expect(daysBetween('2026-08-13', '2026-11-25')).toBe(104);
    expect(daysBetween('2026-11-25', '2026-08-13')).toBe(-104);
  });

  it('5.4 gives ISO weekdays with Monday = 1', () => {
    expect(isoWeekday('2026-09-15')).toBe(2);
    expect(isoWeekday('2027-01-04')).toBe(1);
    expect(isoWeekday('2026-08-15')).toBe(6);
    expect(isoWeekday('2026-08-16')).toBe(7);
    expect(isoWeekday('1969-12-29')).toBe(1);
  });

  it('lists every date of a range, both ends included', () => {
    expect(eachDate('2026-12-30', '2027-01-02')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
    expect(eachDate('2026-09-15', '2026-09-15')).toEqual(['2026-09-15']);
    expect(eachDate('2026-09-16', '2026-09-15')).toEqual([]);
  });

  it('compares dates', () => {
    expect(minDate('2026-08-13', '2026-09-08')).toBe('2026-08-13');
    expect(minDate('2026-09-08', '2026-08-13')).toBe('2026-08-13');
    expect(maxDate('2026-12-17', '2026-09-22')).toBe('2026-12-17');
    expect(maxDate('2026-09-22', '2026-12-17')).toBe('2026-12-17');
    expect(isWithin('2026-09-16', '2026-09-16', '2026-09-18')).toBe(true);
    expect(isWithin('2026-09-18', '2026-09-16', '2026-09-18')).toBe(true);
    expect(isWithin('2026-09-19', '2026-09-16', '2026-09-18')).toBe(false);
  });
});
