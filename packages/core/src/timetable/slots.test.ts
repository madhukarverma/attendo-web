import { describe, expect, test } from 'vitest';
import { slot, WEEKEND } from '../test-fixtures/calendar';
import { checkSlot, overlapping, slotsOfSubjects, slotsOn, weekdaysShown } from './slots';

const entry = { subjectId: 'dsa', weekday: 2, startsAt: '10:00', endsAt: '11:00', room: '' };

describe('TT-F-001 what the form of a class takes', () => {
  test('TT-F-001 a subject and two times are enough', () => {
    expect(checkSlot(entry)).toEqual({ ok: true, fields: { ...entry, room: null } });
  });

  test('TT-F-001 the room is saved as it can be kept, up to 30 characters', () => {
    expect(checkSlot({ ...entry, room: ' B\u0000201 ' })).toMatchObject({
      fields: { room: 'B201' },
    });
    expect(checkSlot({ ...entry, room: '🎓'.repeat(30) })).toMatchObject({ ok: true });
    expect(checkSlot({ ...entry, room: 'x'.repeat(31) })).toEqual({
      ok: false,
      errors: [{ path: 'room', problem: 'too_long' }],
    });
  });

  test('TT-F-001 each empty field says so, in the form order', () => {
    expect(checkSlot({ ...entry, subjectId: '', startsAt: '', endsAt: '' })).toEqual({
      ok: false,
      errors: [
        { path: 'subjectId', problem: 'required' },
        { path: 'startsAt', problem: 'required' },
        { path: 'endsAt', problem: 'required' },
      ],
    });
    // Without a start, an end can't be too early.
    expect(checkSlot({ ...entry, startsAt: '' })).toEqual({
      ok: false,
      errors: [{ path: 'startsAt', problem: 'required' }],
    });
  });

  test.each(['10:00', '09:59', '00:00'])('TT-F-001 TT-401 a class from 10:00 to %s', (endsAt) => {
    expect(checkSlot({ ...entry, endsAt })).toEqual({
      ok: false,
      errors: [{ path: 'endsAt', problem: 'TT-401' }],
    });
  });
});

describe('5.4 the slots of the timetable', () => {
  test('5.4 it has those of the subjects given, not of archived or last semester ones', () => {
    const [dsa, old] = [slot('dsa', 1, '10:00', '11:00'), slot('old', 1, '09:00', '10:00')];
    expect(slotsOfSubjects([old, dsa], [{ id: 'os' }, { id: 'dsa' }])).toEqual([dsa]);
    expect(slotsOfSubjects([old, dsa], [])).toEqual([]);
  });

  test('5.4 a weekday has its own slots, by their start, then by their end', () => {
    const lab = slot('lab', 2, '14:00', '17:00');
    const long = slot('os', 2, '10:00', '12:00');
    const short = slot('dsa', 2, '10:00', '11:00');
    const slots = [lab, long, slot('dsa', 3, '09:00', '10:00'), short];
    expect(slotsOn(slots, 2)).toEqual([short, long, lab]);
    expect(slotsOn(slots, 7)).toEqual([]);
  });
});

describe('TT-F-001 overlaps', () => {
  const [os, dsa, maths] = [
    slot('os', 1, '09:00', '10:30'),
    slot('dsa', 1, '10:00', '11:00'),
    slot('maths', 1, '11:00', '12:00'),
  ] as const;
  const saved = [maths, dsa, os, slot('dlco', 2, '10:00', '11:00')];

  test.each([
    ['inside two', '10:15', '10:20', [os, dsa]],
    ['around all', '08:00', '13:00', [os, dsa, maths]],
    ['between its neighbours', '12:00', '13:00', []],
    ['up to the start of the first', '08:00', '09:00', []],
    ['one minute into the last', '11:59', '13:00', [maths]],
  ])('TT-F-001 a class %s', (_where, startsAt, endsAt, found) => {
    expect(overlapping({ weekday: 1, startsAt, endsAt }, saved, null)).toEqual(found);
  });

  test('TT-F-001 no warning before the form has both times', () => {
    expect(overlapping({ weekday: 1, startsAt: '', endsAt: '13:00' }, saved, null)).toEqual([]);
    expect(overlapping({ weekday: 1, startsAt: '08:00', endsAt: '' }, saved, null)).toEqual([]);
  });

  test('TT-F-001 a changed class does not overlap itself, only the others', () => {
    expect(overlapping({ ...dsa, startsAt: '10:15' }, saved, dsa.id)).toEqual([os]);
  });
});

describe('TT-F-001 the days the week shows', () => {
  test('TT-F-001 a weekend day only when it has a class', () => {
    expect(weekdaysShown([], WEEKEND)).toEqual([1, 2, 3, 4, 5]);
    expect(weekdaysShown([{ weekday: 1 }, { weekday: 7 }], WEEKEND)).toEqual([1, 2, 3, 4, 5, 7]);
  });

  test("TT-F-001 the weekend is the college's own", () => {
    expect(weekdaysShown([], [5])).toEqual([1, 2, 3, 4, 6, 7]);
  });
});
