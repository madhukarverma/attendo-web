import { describe, expect, test } from 'vitest';
import { sessionDates } from '../calendar/class-days';
import { semesterOne as semesterOneEvents } from '../test-fixtures/calendar';
import { dayStripRange, daysOf } from './day-strip';

const semesterOne = { startsOn: '2026-08-13', endsOn: '2026-12-17' };

describe('5.5 the day strip', () => {
  test('5.5 covers the whole term while it runs', () => {
    expect(dayStripRange(semesterOne, '2026-09-15')).toEqual({
      first: '2026-08-13',
      last: '2026-12-17',
    });
  });

  test('5.5 starts 7 days ago in the first week, or before the term starts', () => {
    expect(dayStripRange(semesterOne, '2026-08-20').first).toBe('2026-08-13');
    expect(dayStripRange(semesterOne, '2026-08-19').first).toBe('2026-08-12');
    expect(dayStripRange(semesterOne, '2026-08-01').first).toBe('2026-07-25');
  });

  test('5.5 ends 7 days ahead in the last week, or once the term is over', () => {
    expect(dayStripRange(semesterOne, '2026-12-10').last).toBe('2026-12-17');
    expect(dayStripRange(semesterOne, '2026-12-11').last).toBe('2026-12-18');
    expect(dayStripRange(semesterOne, '2026-12-24').last).toBe('2026-12-31');
  });

  test("5.5 the college's calendar says when it starts and ends, instead of the term", () => {
    const term = { startsOn: '2026-08-01', endsOn: '2026-12-31' };
    const calendar = sessionDates(semesterOneEvents);
    expect(dayStripRange(term, '2026-09-15', calendar)).toEqual({
      first: '2026-08-13',
      last: '2026-12-17',
    });
    expect(dayStripRange(term, '2026-08-13', calendar).first).toBe('2026-08-06');
    expect(dayStripRange(term, '2026-12-17', calendar).last).toBe('2026-12-24');
  });

  test('5.5 the term stands in for what the calendar does not say', () => {
    const calendar = { classesStart: null, semesterEnd: '2026-12-01' };
    expect(dayStripRange(semesterOne, '2026-09-15', calendar)).toEqual({
      first: '2026-08-13',
      last: '2026-12-01',
    });
    expect(dayStripRange(semesterOne, '2026-09-15', sessionDates([]))).toEqual(
      dayStripRange(semesterOne, '2026-09-15'),
    );
  });

  test('5.5 has every day of the range once, both ends included', () => {
    expect(daysOf({ first: '2026-08-30', last: '2026-09-02' })).toEqual([
      '2026-08-30',
      '2026-08-31',
      '2026-09-01',
      '2026-09-02',
    ]);
    expect(daysOf(dayStripRange(semesterOne, '2026-09-15'))).toHaveLength(127);
  });
});
