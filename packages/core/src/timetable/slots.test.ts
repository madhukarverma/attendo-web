import { describe, expect, it } from 'vitest';
import {
  findOverlaps,
  overlaps,
  personalDay,
  slotsOn,
  validateSlotTimes,
  visibleWeekdays,
} from './slots';
import type { Slot } from './types';

const slot = (id: string, weekday: Slot['weekday'], startsAt: string, endsAt: string): Slot => ({
  id,
  weekday,
  startsAt,
  endsAt,
  subjectId: `subject-${id}`,
  room: 'B201',
});

describe('5.4 timetable slots (TT-F-001)', () => {
  it('TT-F-001 TT-401 refuses a slot whose start is not before its end', () => {
    expect(validateSlotTimes('10:00', '11:00')).toBeNull();
    expect(validateSlotTimes('10:00', '10:00')).toBe('TT-401');
    expect(validateSlotTimes('11:00', '10:00')).toBe('TT-401');
    expect(validateSlotTimes('25:00', '26:00')).toBe('TT-401');
    expect(validateSlotTimes('10:00', '')).toBe('TT-401');
  });

  it('5.4 on(date) keeps the weekday and sorts by start, then end', () => {
    const slots = [
      slot('c', 2, '14:00', '15:00'),
      slot('b', 2, '10:00', '12:00'),
      slot('a', 2, '10:00', '11:00'),
      slot('x', 3, '09:00', '10:00'),
    ];
    // 2026-09-15 is a Tuesday.
    expect(slotsOn(slots, '2026-09-15').map((s) => s.id)).toEqual(['a', 'b', 'c']);
    expect(slotsOn(slots, '2026-09-19')).toEqual([]);
  });

  it('5.4 overlaps(a, b) needs the same weekday and a shared minute', () => {
    expect(overlaps(slot('a', 1, '10:00', '11:00'), slot('b', 1, '10:30', '11:30'))).toBe(true);
    expect(overlaps(slot('a', 1, '10:00', '12:00'), slot('b', 1, '10:30', '11:00'))).toBe(true);
    expect(overlaps(slot('a', 1, '10:00', '11:00'), slot('b', 1, '11:00', '12:00'))).toBe(false);
    expect(overlaps(slot('a', 1, '11:00', '12:00'), slot('b', 1, '10:00', '11:00'))).toBe(false);
    expect(overlaps(slot('a', 1, '10:00', '11:00'), slot('b', 2, '10:00', '11:00'))).toBe(false);
  });

  it('TT-F-001 lists the overlapping slots for the warning, ignoring the slot being edited', () => {
    const saved = [
      slot('dsa', 1, '10:00', '11:00'),
      slot('os', 1, '09:00', '10:30'),
      slot('cn', 1, '11:00', '12:00'),
    ];
    const candidate = { weekday: 1 as const, startsAt: '10:15', endsAt: '10:45' };
    expect(findOverlaps(candidate, saved).map((s) => s.id)).toEqual(['os', 'dsa']);
    expect(findOverlaps({ ...candidate, id: 'dsa' }, saved).map((s) => s.id)).toEqual(['os']);
  });

  it('5.4 builds the personal effective day', () => {
    const day = personalDay(
      [slot('b', 2, '11:00', '12:00'), slot('a', 2, '09:00', '10:00')],
      '2026-09-15',
    );
    expect(day).toEqual([
      {
        ref: { table: 'timetable_slots', id: 'a' },
        source: 'personal',
        subjectId: 'subject-a',
        startsAt: '09:00',
        endsAt: '10:00',
        room: 'B201',
        cancelled: false,
        change: null,
      },
      expect.objectContaining({ ref: { table: 'timetable_slots', id: 'b' } }),
    ]);
  });

  it('TT-F-001 hides weekend columns unless they have slots', () => {
    expect(visibleWeekdays([])).toEqual([1, 2, 3, 4, 5]);
    expect(visibleWeekdays([{ weekday: 6 }])).toEqual([1, 2, 3, 4, 5, 6]);
    expect(visibleWeekdays([{ weekday: 7 }, { weekday: 1 }])).toEqual([1, 2, 3, 4, 5, 7]);
  });
});
