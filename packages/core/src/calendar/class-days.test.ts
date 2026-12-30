import { describe, expect, test } from 'vitest';
import { own, semesterOne, semesterTwo, WEEKEND } from '../test-fixtures/calendar';
import { dayOff, outsideClasses, sessionDates } from './class-days';

const official = (...event: Parameters<typeof own>) => ({
  ...own(...event),
  source: 'official' as const,
});

describe('5.5 when classes and the semester start and end', () => {
  test("5.5 the college's calendars say it for both semesters", () => {
    expect(sessionDates(semesterOne)).toEqual({
      classesStart: '2026-08-13',
      classesEnd: '2026-11-25',
      semesterEnd: '2026-12-17',
    });
    expect(sessionDates(semesterTwo)).toEqual({
      classesStart: '2027-01-04',
      classesEnd: '2027-04-21',
      semesterEnd: '2027-05-14',
    });
  });

  test('5.5 the first start, the last end and the last exam count', () => {
    const events = [
      official('classes_start', 'Second years', '2026-08-20'),
      official('classes_start', 'First years', '2026-08-13'),
      official('classes_end', 'Labs', '2026-11-20', '2026-11-27'),
      official('classes_end', 'Theory', '2026-11-25'),
    ];
    const dates = { classesStart: '2026-08-13', classesEnd: '2026-11-27' };
    // Without an exam the semester ends with its classes.
    expect(sessionDates(events)).toEqual({ ...dates, semesterEnd: '2026-11-27' });
    const exams = [
      official('exam', 'Theory', '2026-12-04', '2026-12-17'),
      official('exam', 'Labs', '2026-12-01', '2026-12-03'),
    ];
    expect(sessionDates([...events, ...exams])).toEqual({ ...dates, semesterEnd: '2026-12-17' });
  });

  test('5.5 a calendar without its final exams yet does not end before its classes', () => {
    const events = semesterOne.filter(({ title }) => !title.startsWith('Final assessment'));
    expect(events).toHaveLength(semesterOne.length - 2);
    expect(sessionDates(events).semesterEnd).toBe('2026-11-25');
  });

  test("5.5 the student's own events never move them", () => {
    const added = [
      own('exam', 'Resit', '2027-01-20'),
      own('classes_end', 'Mine', '2026-10-01'),
      own('classes_start', 'Mine', '2026-08-01'),
    ];
    expect(sessionDates([...added, ...semesterOne])).toEqual(sessionDates(semesterOne));
    expect(sessionDates(added)).toEqual({
      classesStart: null,
      classesEnd: null,
      semesterEnd: null,
    });
  });
});

describe('5.5 days off', () => {
  const college = { weekendDays: WEEKEND, events: semesterOne };

  test.each([
    ['2026-09-14', 'holiday'], // Ganesh Chaturthi, a Monday
    ['2026-09-04', 'holiday'], // Sportsfete, its first day
    ['2026-09-06', 'holiday'], // and its last, a Sunday
    ['2026-09-19', 'weekend'],
    ['2026-09-15', null],
    ['2026-09-16', null], // an exam is no day off
  ])('5.5 %s: %s', (date, off) => {
    expect(dayOff(date, college)).toBe(off);
  });

  test("5.5 the student's own holiday is one too", () => {
    const events = [own('holiday', 'Wedding', '2026-09-15'), ...semesterOne];
    expect(dayOff('2026-09-15', { ...college, events })).toBe('holiday');
  });
});

describe('5.5 before, while and after the classes of a session', () => {
  test.each([
    ['2026-08-12', 'notStarted'],
    ['2026-08-13', null],
    ['2026-11-25', null],
    ['2026-11-26', 'ended'],
  ])('5.5 %s: %s', (date, outside) => {
    expect(outsideClasses(date, semesterOne)).toBe(outside);
  });

  test('5.5 with only a start or only an end, classes never have an end or a start', () => {
    const start = official('classes_start', 'Start', '2026-08-13');
    const end = official('classes_end', 'End', '2026-11-25');
    expect(outsideClasses('2026-08-01', [start])).toBeNull();
    expect(outsideClasses('2026-12-01', [end])).toBeNull();
  });
});
