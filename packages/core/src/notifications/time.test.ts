import { describe, expect, test } from 'vitest';
import {
  addDays,
  daysBetween,
  fromLocal,
  isValidTimeZone,
  minutesOfDay,
  normalizeTime,
  toLocal,
} from './time';

describe('local time in an institution time zone (plan D4)', () => {
  test('ACAD-F-001 converts an instant to the Asia/Kolkata date and minutes', () => {
    expect(toLocal(new Date('2026-09-15T03:30:00Z'), 'Asia/Kolkata')).toEqual({
      date: '2026-09-15',
      minutes: 9 * 60,
    });
  });

  test('ACAD-F-001 converts an Asia/Kolkata date and time to an instant', () => {
    expect(fromLocal('2026-09-15', '09:00', 'Asia/Kolkata').toISOString()).toBe(
      '2026-09-15T03:30:00.000Z',
    );
    expect(fromLocal('2026-09-15', '00:00', 'Asia/Kolkata').toISOString()).toBe(
      '2026-09-14T18:30:00.000Z',
    );
  });

  test('ACAD-F-001 a zone behind UTC rolls the local date back', () => {
    expect(toLocal(new Date('2026-09-15T03:30:00Z'), 'America/New_York')).toEqual({
      date: '2026-09-14',
      minutes: 23 * 60 + 30,
    });
  });

  test('ACAD-F-001 follows daylight saving in Europe/London', () => {
    expect(fromLocal('2026-07-01', '12:00', 'Europe/London').toISOString()).toBe(
      '2026-07-01T11:00:00.000Z',
    );
    expect(fromLocal('2026-12-01', '12:00', 'Europe/London').toISOString()).toBe(
      '2026-12-01T12:00:00.000Z',
    );
    // 01:30 doesn't exist on 28 Mar 2027: it moves forward to 02:30 BST.
    expect(fromLocal('2027-03-28', '01:30', 'Europe/London').toISOString()).toBe(
      '2027-03-28T01:30:00.000Z',
    );
    // 01:30 happens twice on 25 Oct 2026: either instant reads 01:30 locally.
    const repeated = fromLocal('2026-10-25', '01:30', 'Europe/London');
    expect(toLocal(repeated, 'Europe/London')).toEqual({ date: '2026-10-25', minutes: 90 });
  });

  test('round-trips every quarter hour of a day', () => {
    for (let minutes = 0; minutes < 24 * 60; minutes += 15) {
      const time = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
      expect(toLocal(fromLocal('2026-09-15', time, 'Asia/Kolkata'), 'Asia/Kolkata')).toEqual({
        date: '2026-09-15',
        minutes,
      });
    }
  });

  test('adds days across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });

  test('counts days between two dates', () => {
    expect(daysBetween('2026-09-15', '2026-09-17')).toBe(2);
    expect(daysBetween('2026-09-15', '2026-09-14')).toBe(-1);
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
  });

  test('PERF-N-012 stays correct after the reading cache fills and is cleared', () => {
    const start = Date.parse('2026-01-01T00:00:00Z');
    for (let minute = 0; minute <= 20_001; minute += 1) {
      toLocal(new Date(start + minute * 60_000), 'Asia/Kolkata');
    }
    expect(toLocal(new Date('2026-09-15T03:30:42Z'), 'Asia/Kolkata')).toEqual({
      date: '2026-09-15',
      minutes: 540,
    });
    expect(() => toLocal(new Date(Number.NaN), 'Asia/Kolkata')).toThrow(RangeError);
  });

  test('normalises Postgres times with seconds', () => {
    expect(normalizeTime('14:00:00')).toBe('14:00');
    expect(normalizeTime('09:05')).toBe('09:05');
  });

  test('refuses malformed dates, times and zones', () => {
    expect(() => minutesOfDay('24:00')).toThrow(RangeError);
    expect(() => minutesOfDay('9:00')).toThrow(RangeError);
    expect(() => fromLocal('15-09-2026', '09:00', 'Asia/Kolkata')).toThrow(RangeError);
    expect(isValidTimeZone('Asia/Kolkata')).toBe(true);
    expect(isValidTimeZone('Mars/Olympus_Mons')).toBe(false);
  });
});
