import { describe, expect, it } from 'vitest';
import { NITT_WEEKEND, julyCalendar, nth, seedTerms } from '../../test-support/seed';
import { personalDay } from '../../timetable/slots';
import type { DayClass, Slot } from '../../timetable/types';
import { classDayCalendar, sessionBounds } from '../class-days';
import { classOccurrences, feedRange } from './occurrences';

const days = classDayCalendar({
  weekendDays: NITT_WEEKEND,
  events: julyCalendar,
  ...sessionBounds(julyCalendar),
});

const weekdaySlots: Slot[] = ([1, 2, 3, 4, 5] as const).map((weekday) => ({
  id: `slot-${String(weekday)}`,
  weekday,
  startsAt: '09:00',
  endsAt: '09:50',
  subjectId: 'dsa',
  room: null,
}));

describe('CAL-F-010 class occurrences in the feed', () => {
  it('CAL-F-010 covers the term start to the term end plus 30 days', () => {
    expect(feedRange(nth(seedTerms, 0))).toEqual({ from: '2026-08-13', to: '2027-01-16' });
  });

  it('CAL-F-010 lists a class on each of the 68 class days of the July 2026 session', () => {
    const range = feedRange(nth(seedTerms, 0));
    const occurrences = classOccurrences({
      ...range,
      isClassDay: (date) => days.isClassDay(date),
      dayClasses: (date) => personalDay(weekdaySlots, date),
    });
    expect(occurrences).toHaveLength(68);
    expect(occurrences[0]?.date).toBe('2026-08-13');
    expect(occurrences.at(-1)?.date).toBe('2026-11-25');
    expect(occurrences.some((o) => o.date === '2026-09-14')).toBe(false); // Ganesh Chaturthi
  });

  it('CAL-F-010 drops cancelled classes and keeps extra classes on any day', () => {
    const cancelled: DayClass = {
      ref: { table: 'group_timetable_slots', id: 'g1' },
      source: 'group',
      subjectId: 'os',
      startsAt: '10:00',
      endsAt: '11:00',
      room: null,
      cancelled: true,
      change: { kind: 'cancelled', changeId: 'c1', note: null, previous: null },
    };
    const extra: DayClass = {
      ref: { table: 'group_changes', id: 'c2' },
      source: 'extra',
      subjectId: 'os',
      startsAt: '10:00',
      endsAt: '11:00',
      room: 'A105',
      cancelled: false,
      change: { kind: 'extra_class', changeId: 'c2', note: null, previous: null },
    };
    const groupSlot: DayClass = {
      ...extra,
      ref: { table: 'group_timetable_slots', id: 'g2' },
      source: 'group',
      change: null,
    };
    // Fri 18 Sep is a class day; Sat 19 Sep isn't.
    const occurrences = classOccurrences({
      from: '2026-09-18',
      to: '2026-09-19',
      isClassDay: (date) => days.isClassDay(date),
      dayClasses: () => [cancelled, extra, groupSlot],
    });
    expect(occurrences.map((o) => [o.date, o.entry.ref.id])).toEqual([
      ['2026-09-18', 'c2'],
      ['2026-09-18', 'g2'],
      ['2026-09-19', 'c2'],
    ]);
  });
});
