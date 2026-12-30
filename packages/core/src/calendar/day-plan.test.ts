import { describe, expect, test } from 'vitest';
import { daysOf } from '../dates/day-strip';
import { own, semesterOne, semesterTwo, slot, WEEKEND } from '../test-fixtures/calendar';
import { dayPlan } from './day-plan';

const week = [1, 2, 3, 4, 5].map((weekday) => slot('dsa', weekday, '10:00', '11:00'));
const saturdayLab = slot('lab', 6, '09:00', '12:00');
const days = { weekendDays: WEEKEND, events: semesterOne, slots: week };
const year = daysOf({ first: '2026-07-01', last: '2027-07-31' });

const withClasses = (plan: typeof days) =>
  year.filter((date) => dayPlan(date, plan).classes.length > 0);

describe("5.5 a day's classes", () => {
  test('5.5 a weekday has the classes of its weekday, in order', () => {
    const later = slot('os', 2, '14:00', '15:00');
    const plan = dayPlan('2026-09-15', { ...days, slots: [later, ...week] });
    expect(plan).toEqual({ classes: [slot('dsa', 2, '10:00', '11:00'), later], noClasses: null });
  });

  test.each([
    ['a holiday, by its name', '2026-09-14', { why: 'holiday', title: 'Ganesh Chaturthi' }],
    ['a holiday on a Sunday', '2026-11-08', { why: 'holiday', title: 'Diwali (Deepavali)' }],
    ['a weekend day', '2026-09-19', { why: 'weekend' }],
    ['the day before classes start', '2026-08-12', { why: 'notStarted' }],
    ['the day after they end', '2026-11-26', { why: 'ended' }],
    ['a holiday after they end', '2026-12-25', { why: 'holiday', title: 'Christmas' }],
    ['a weekend day after they end', '2026-11-28', { why: 'weekend' }],
  ])('5.5 none on %s', (_day, date, noClasses) => {
    expect(dayPlan(date, days)).toEqual({ classes: [], noClasses });
  });

  test('5.5 none on a weekday that the timetable leaves free', () => {
    const slots = [slot('dsa', 1, '10:00', '11:00')];
    expect(dayPlan('2026-09-15', { ...days, slots }).noClasses).toEqual({ why: 'free' });
  });

  test('5.5 without a timetable that is the reason, whatever the day', () => {
    for (const date of ['2026-09-15', '2026-09-14', '2026-09-19', '2026-12-25']) {
      expect(dayPlan(date, { ...days, slots: [] }).noClasses).toEqual({ why: 'noTimetable' });
    }
  });

  test("5.5 any weekday that is no holiday, when the calendar doesn't say when classes run", () => {
    const events = semesterOne.filter(({ kind }) => kind !== 'classes_start');
    expect(dayPlan('2026-08-12', { ...days, events }).noClasses).toBeNull();
    expect(dayPlan('2026-12-24', { ...days, events }).noClasses).toBeNull();
    expect(dayPlan('2026-12-25', { ...days, events }).classes).toEqual([]);
  });

  test("5.5 the student's own holiday cancels that day's classes", () => {
    const events = [own('holiday', 'Wedding', '2026-09-15', '2026-09-16'), ...semesterOne];
    expect(dayPlan('2026-09-16', { ...days, events })).toEqual({
      classes: [],
      noClasses: { why: 'holiday', title: 'Wedding' },
    });
    expect(dayPlan('2026-09-17', { ...days, events }).noClasses).toBeNull();
  });
});

describe('5.5 a class on a weekend day (Stage 3 D2)', () => {
  const slots = [...week, saturdayLab];

  test('5.5 it takes place', () => {
    expect(dayPlan('2026-09-19', { ...days, slots })).toEqual({
      classes: [saturdayLab],
      noClasses: null,
    });
    expect(dayPlan('2026-09-20', { ...days, slots }).noClasses).toEqual({ why: 'weekend' });
  });

  test('5.5 but not on a holiday, nor outside the classes of the session', () => {
    expect(dayPlan('2026-09-26', { ...days, slots }).noClasses).toEqual({
      why: 'holiday',
      title: 'Festember',
    });
    expect(dayPlan('2026-08-08', { ...days, slots }).noClasses).toEqual({ why: 'weekend' });
    expect(dayPlan('2026-11-28', { ...days, slots }).noClasses).toEqual({ why: 'weekend' });
  });
});

describe('5.5 a whole semester, day by day', () => {
  // The counts that the official calendars print, and the Saturdays between them.
  test.each([
    ['Semester I', semesterOne, 68, '2026-08-13', '2026-11-25', 12],
    ['Semester II', semesterTwo, 70, '2027-01-04', '2027-04-21', 13],
  ])('5.5 %s has its class days', (_name, events, count, first, last, saturdays) => {
    const plan = { ...days, events };
    const classDays = withClasses(plan);
    expect(classDays).toHaveLength(count);
    expect([classDays[0], classDays.at(-1)]).toEqual([first, last]);
    const more = withClasses({ ...plan, slots: [...week, saturdayLab] });
    expect(more).toHaveLength(count + saturdays);
  });

  test('5.5 every day has classes or a reason, never both and never neither', () => {
    for (const date of year) {
      const { classes, noClasses } = dayPlan(date, days);
      expect([date, classes.length > 0]).toEqual([date, noClasses === null]);
    }
  });
});
