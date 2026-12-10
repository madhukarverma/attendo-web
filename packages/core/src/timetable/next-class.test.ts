import { describe, expect, it } from 'vitest';
import { nextClass } from './next-class';
import type { DayClass } from './types';

const entry = (id: string, startsAt: string, endsAt: string, cancelled = false): DayClass => ({
  ref: { table: 'timetable_slots', id },
  source: 'personal',
  subjectId: id,
  startsAt,
  endsAt,
  room: null,
  cancelled,
  change: null,
});

const day = [
  entry('os', '14:00', '15:00'),
  entry('dsa', '10:00', '11:00'),
  entry('cn', '11:00', '12:00'),
];

describe('5.4 next(now) for the Home "Next class" card (HOME-F-002)', () => {
  it('HOME-F-002 shows the class in progress as "Now"', () => {
    expect(nextClass(day, '10:30')).toEqual({ entry: day[1], inProgress: true });
    expect(nextClass(day, '10:00')).toEqual({ entry: day[1], inProgress: true });
  });

  it('HOME-F-002 shows the next class when none is running', () => {
    expect(nextClass(day, '09:00')).toEqual({ entry: day[1], inProgress: false });
    expect(nextClass(day, '12:30')).toEqual({ entry: day[0], inProgress: false });
  });

  it('5.4 a class ending now is over: the next one starts now', () => {
    expect(nextClass(day, '11:00')?.entry.subjectId).toBe('cn');
  });

  it('5.4 skips cancelled classes and returns null after the last class', () => {
    const withCancelled = [entry('dsa', '10:00', '11:00', true), entry('cn', '11:00', '12:00')];
    expect(nextClass(withCancelled, '10:15')?.entry.subjectId).toBe('cn');
    expect(nextClass(day, '15:00')).toBeNull();
    expect(nextClass([], '09:00')).toBeNull();
  });
});
