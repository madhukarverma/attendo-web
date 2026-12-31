import { describe, expect, test } from 'vitest';
import { slot } from '../test-fixtures/calendar';
import { countMarked, daySubjects, nextClass } from './day-classes';

const dsa = slot('dsa', 2, '10:00', '11:00');
const os = slot('os', 2, '11:00', '12:00');
const lab = slot('dsa', 2, '14:00', '17:00');
const day = [dsa, os, lab];

describe('5.4 the next class (HOME-F-002)', () => {
  test.each([
    ['08:00', dsa, false],
    ['09:59', dsa, false],
    ['10:00', dsa, true],
    ['10:59', dsa, true],
    // The minute a class ends, it is over and the one after it runs.
    ['11:00', os, true],
    ['12:00', lab, false],
    ['16:59', lab, true],
  ])('HOME-F-002 at %s', (now, next, running) => {
    expect(nextClass(day, now)).toEqual({ slot: next, running });
  });

  test('HOME-F-002 none once the last class ends, or on a day without classes', () => {
    expect(nextClass(day, '17:00')).toBeNull();
    expect(nextClass([], '08:00')).toBeNull();
  });

  test('5.4 of two at the same time, the one that starts first, until it ends', () => {
    const long = slot('os', 2, '10:00', '12:00');
    const inside = slot('dsa', 2, '10:30', '11:00');
    expect(nextClass([long, inside], '10:45')?.slot).toBe(long);
    expect(nextClass([long, inside], '11:30')?.slot).toBe(long);
  });
});

describe("8.4 a day's subjects in Classes", () => {
  const rows = [{ id: 'dlco' }, { id: 'dsa' }, { id: 'maths' }, { id: 'os' }] as const;
  const [dlco, dsaRow, maths, osRow] = rows;

  test('8.4 the ones with classes come first, in class order, and the others are folded', () => {
    expect(daySubjects(rows, [os, dsa])).toEqual({
      listed: [
        { row: osRow, classes: [os] },
        { row: dsaRow, classes: [dsa] },
      ],
      folded: [dlco, maths],
    });
  });

  test('8.4 a subject with two classes has one row, with both, at the place of the first', () => {
    expect(daySubjects(rows, day).listed).toEqual([
      { row: dsaRow, classes: [dsa, lab] },
      { row: osRow, classes: [os] },
    ]);
  });

  test('8.4 on a day without classes every subject is listed, in its own order', () => {
    const all = { listed: rows.map((row) => ({ row, classes: [] })), folded: [] };
    expect(daySubjects(rows, [])).toEqual(all);
    // A class whose subject isn't among the rows is no reason to fold them all.
    expect(daySubjects(rows, [slot('gone', 2, '09:00', '10:00')])).toEqual(all);
  });
});

describe('HOME-F-002 "3 classes today, 1 marked"', () => {
  test("HOME-F-002 a subject's mark covers all of its classes that day", () => {
    expect(countMarked(day, new Set())).toBe(0);
    expect(countMarked(day, new Set(['os', 'maths']))).toBe(1);
    expect(countMarked(day, new Set(['dsa']))).toBe(2);
  });
});
