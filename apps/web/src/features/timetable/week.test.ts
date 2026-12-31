import { describe, expect, it } from 'vitest';
import type { TimetableClass } from './timetable';
import { hourText, lastEnd, weekOf } from './week';

// The week in words (TT-F-001). Which days it has and in what order their classes come is core's
// (weekdaysShown, slotsOn), and how they lie in the grid is WeekGrid's.

const SUBJECT = { id: 'dsa', name: 'Data Structures', shortName: 'DSA', colorIndex: 3 };

function lesson(weekday: number, startsAt: string, endsAt: string): TimetableClass {
  const id = `${String(weekday)} ${startsAt}`;
  return { id, subject: SUBJECT, subjectId: 'dsa', weekday, startsAt, endsAt, room: 'Orion' };
}

describe('8.5 the week', () => {
  it('TT-F-001 has a class in words, in its subject’s colour, and in minutes', () => {
    const [monday, ...others] = weekOf([lesson(1, '09:05', '13:00')], [6, 7], '{start} to {end}');
    expect(monday).toEqual({
      value: '1',
      short: 'Mon',
      name: 'Monday',
      classes: [
        {
          id: '1 09:05',
          name: 'DSA',
          time: '9:05 AM to 1:00 PM',
          room: 'Orion',
          color: 'var(--subject-3)',
          start: 545,
          end: 780,
        },
      ],
    });
    expect(others.map(({ name }) => name)).toEqual(['Tuesday', 'Wednesday', 'Thursday', 'Friday']);
  });

  it('TT-F-001 has a weekend day only for a class of its own', () => {
    const shorts = (weekendDays: number[]) =>
      weekOf([lesson(6, '09:00', '10:00')], weekendDays, '').map(({ short }) => short);
    expect(shorts([6, 7])).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    expect(shorts([5, 6])).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Sat', 'Sun']);
  });

  it('TT-F-001 says a full hour without its minutes', () => {
    expect([0, 8, 12, 13].map(hourText)).toEqual(['12 AM', '8 AM', '12 PM', '1 PM']);
  });

  it('TT-F-001 the next class of a day starts when its last one ends', () => {
    const long = lesson(1, '09:00', '12:00');
    const classes = [lesson(2, '15:00', '16:00'), long, lesson(1, '10:00', '11:00')];
    expect(lastEnd(classes, 1)).toBe('12:00');
    expect(lastEnd(classes, 3)).toBe('');
  });
});
