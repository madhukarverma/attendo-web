import { describe, expect, it } from 'vitest';
import type { Slot } from '../timetable/types';
import { changeLabel, showsCancellationPrompt, type GroupChange } from './changes';
import {
  checkChangeSlot,
  effectiveDay,
  slotRunsOn,
  type EffectiveDayInput,
  type GroupSlot,
} from './effective-day';

// 15 Sep 2026 (the fixed test clock's date, 14.3) is a Tuesday.
const TUESDAY = '2026-09-15';

const subjects = new Map([
  ['course-dsa', 'subject-dsa'],
  ['course-os', 'subject-os'],
  ['course-dbms', 'subject-dbms'],
]);

function groupSlot(overrides: Partial<GroupSlot>): GroupSlot {
  return {
    id: 'g-dsa',
    courseId: 'course-dsa',
    weekday: 2,
    startsAt: '10:00',
    endsAt: '11:00',
    room: 'A105',
    validFrom: '2026-08-13',
    validTo: null,
    ...overrides,
  };
}

function personalSlot(overrides: Partial<Slot>): Slot {
  return {
    id: 'p-os',
    weekday: 2,
    startsAt: '14:00',
    endsAt: '15:00',
    subjectId: 'subject-os',
    room: 'B201',
    ...overrides,
  };
}

function change(overrides: Partial<GroupChange>): GroupChange {
  return {
    id: 'change-1',
    date: TUESDAY,
    kind: 'cancelled',
    slotId: 'g-dsa',
    courseId: 'course-dsa',
    newStartsAt: null,
    newEndsAt: null,
    newRoom: null,
    note: null,
    createdAt: '2026-09-14T10:00:00Z',
    revokedAt: null,
    ...overrides,
  };
}

function day(overrides: Partial<EffectiveDayInput>): EffectiveDayInput {
  return {
    date: TUESDAY,
    isClassDay: true,
    personalSlots: [],
    followedGroups: [],
    subjectIdByCourseId: subjects,
    ...overrides,
  };
}

describe('effective timetable (5.4 step 2)', () => {
  it('5.4 without a followed group, the day is the personal slots of that weekday, sorted', () => {
    const result = effectiveDay(
      day({
        personalSlots: [
          personalSlot({ id: 'late' }),
          personalSlot({ id: 'early', startsAt: '09:00', endsAt: '10:00' }),
          personalSlot({ id: 'monday', weekday: 1 }),
        ],
      }),
    );
    expect(result.map((entry) => entry.ref.id)).toEqual(['early', 'late']);
    expect(result[0]).toMatchObject({
      ref: { table: 'timetable_slots' },
      source: 'personal',
      change: null,
    });
  });

  it('TT-F-002 GRP-F-020 following a group adds its slots for courses the student takes', () => {
    const result = effectiveDay(
      day({
        personalSlots: [personalSlot({})],
        followedGroups: [
          {
            slots: [
              groupSlot({}),
              groupSlot({
                id: 'g-elective',
                courseId: 'course-elective',
                startsAt: '12:00',
                endsAt: '13:00',
              }),
              groupSlot({ id: 'g-wednesday', weekday: 3 }),
            ],
            changes: [],
          },
        ],
      }),
    );
    expect(result.map((entry) => [entry.ref.id, entry.source, entry.subjectId])).toEqual([
      ['g-dsa', 'group', 'subject-dsa'],
      ['p-os', 'personal', 'subject-os'],
    ]);
    expect(result[0]?.ref.table).toBe('group_timetable_slots');
  });

  it('5.4 group slots run only inside their validity dates', () => {
    const slot = groupSlot({ validFrom: '2026-09-01', validTo: '2026-09-15' });
    expect(slotRunsOn(slot, TUESDAY)).toBe(true);
    expect(slotRunsOn(slot, '2026-09-22')).toBe(false);
    expect(slotRunsOn(groupSlot({ validFrom: '2026-09-16' }), TUESDAY)).toBe(false);
    expect(slotRunsOn(groupSlot({}), '2026-09-16')).toBe(false);
  });

  it('5.4 a personal slot of the same subject and time overrides the group slot (D9)', () => {
    const result = effectiveDay(
      day({
        personalSlots: [
          personalSlot({
            id: 'p-dsa',
            subjectId: 'subject-dsa',
            startsAt: '10:00',
            endsAt: '11:00',
            room: 'Lab 2',
          }),
        ],
        followedGroups: [{ slots: [groupSlot({})], changes: [] }],
      }),
    );
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ ref: { id: 'p-dsa' }, source: 'personal', room: 'Lab 2' });
  });

  it('5.4 a personal slot of another subject at the same time does not override', () => {
    const result = effectiveDay(
      day({
        personalSlots: [personalSlot({ startsAt: '10:00', endsAt: '11:00' })],
        followedGroups: [{ slots: [groupSlot({})], changes: [] }],
      }),
    );
    expect(result.map((entry) => entry.ref.id)).toEqual(['g-dsa', 'p-os']);
  });

  it('5.4 on a day without classes, regular slots are dropped but extra classes stay', () => {
    const result = effectiveDay(
      day({
        isClassDay: false,
        personalSlots: [personalSlot({})],
        followedGroups: [
          {
            slots: [groupSlot({})],
            changes: [
              change({}),
              change({
                id: 'extra',
                kind: 'extra_class',
                slotId: null,
                newStartsAt: '09:00',
                newEndsAt: '10:00',
              }),
            ],
          },
        ],
      }),
    );
    expect(result.map((entry) => entry.ref.id)).toEqual(['extra']);
  });

  it('5.4 entries starting together are ordered by end time, then id', () => {
    const result = effectiveDay(
      day({
        personalSlots: [
          personalSlot({ id: 'b', startsAt: '09:00', endsAt: '11:00' }),
          personalSlot({ id: 'c', startsAt: '09:00', endsAt: '10:00' }),
          personalSlot({ id: 'a', startsAt: '09:00', endsAt: '11:00' }),
        ],
      }),
    );
    expect(result.map((entry) => entry.ref.id)).toEqual(['c', 'a', 'b']);
  });
});

describe('group changes in the day view (5.9)', () => {
  it('GRP-F-031 acceptance: a cancelled DSA on Tuesday shows the label and prompt, and nothing is marked', () => {
    const result = effectiveDay(
      day({
        followedGroups: [
          { slots: [groupSlot({})], changes: [change({ note: 'Faculty on leave' })] },
        ],
      }),
    );
    const dsa = result.find((entry) => entry.subjectId === 'subject-dsa');
    expect(dsa).toMatchObject({
      cancelled: true,
      change: { kind: 'cancelled', changeId: 'change-1', note: 'Faculty on leave', previous: null },
    });
    if (!dsa) throw new Error('DSA should be in the day view');
    expect(changeLabel(dsa)).toEqual({ key: 'cancelled' });
    expect(showsCancellationPrompt(dsa, null, { date: TUESDAY, today: TUESDAY })).toBe(true);
    // The function only describes the day: it never returns or writes a mark (0.4 rule 8).
    expect(Object.keys(dsa)).not.toContain('mark');
  });

  it('GRP-F-011 a room change replaces the room and keeps the previous values', () => {
    const [dsa] = effectiveDay(
      day({
        followedGroups: [
          { slots: [groupSlot({})], changes: [change({ kind: 'room_change', newRoom: 'B201' })] },
        ],
      }),
    );
    expect(dsa).toMatchObject({
      room: 'B201',
      cancelled: false,
      change: {
        kind: 'room_change',
        previous: { startsAt: '10:00', endsAt: '11:00', room: 'A105' },
      },
    });
  });

  it('GRP-F-011 a time change replaces the times, and the room when one is given', () => {
    const moved = effectiveDay(
      day({
        followedGroups: [
          {
            slots: [groupSlot({})],
            changes: [change({ kind: 'time_change', newStartsAt: '14:00', newEndsAt: '15:00' })],
          },
        ],
      }),
    );
    expect(moved[0]).toMatchObject({ startsAt: '14:00', endsAt: '15:00', room: 'A105' });
    const movedAndRoom = effectiveDay(
      day({
        followedGroups: [
          {
            slots: [groupSlot({})],
            changes: [
              change({
                kind: 'time_change',
                newStartsAt: '14:00',
                newEndsAt: '15:00',
                newRoom: 'C3',
              }),
            ],
          },
        ],
      }),
    );
    expect(movedAndRoom[0]).toMatchObject({ startsAt: '14:00', room: 'C3' });
  });

  it('GRP-F-011 a moved class is re-sorted by its new time', () => {
    const result = effectiveDay(
      day({
        personalSlots: [personalSlot({ startsAt: '12:00', endsAt: '13:00' })],
        followedGroups: [
          {
            slots: [groupSlot({})],
            changes: [change({ kind: 'time_change', newStartsAt: '15:00', newEndsAt: '16:00' })],
          },
        ],
      }),
    );
    expect(result.map((entry) => entry.ref.id)).toEqual(['p-os', 'g-dsa']);
  });

  it('GRP-F-011 an extra class is added as a one-off entry for a course the student takes', () => {
    const result = effectiveDay(
      day({
        followedGroups: [
          {
            slots: [],
            changes: [
              change({
                id: 'extra-dbms',
                kind: 'extra_class',
                slotId: null,
                courseId: 'course-dbms',
                newStartsAt: '16:00',
                newEndsAt: '17:00',
                newRoom: 'A105',
                note: 'Make-up',
              }),
              change({
                id: 'extra-other',
                kind: 'extra_class',
                slotId: null,
                courseId: 'course-elective',
                newStartsAt: '16:00',
                newEndsAt: '17:00',
              }),
            ],
          },
        ],
      }),
    );
    expect(result).toEqual([
      {
        ref: { table: 'group_changes', id: 'extra-dbms' },
        source: 'extra',
        subjectId: 'subject-dbms',
        startsAt: '16:00',
        endsAt: '17:00',
        room: 'A105',
        cancelled: false,
        change: { kind: 'extra_class', changeId: 'extra-dbms', note: 'Make-up', previous: null },
      },
    ]);
  });

  it('GRP-F-011 an extra class without times is ignored', () => {
    const result = effectiveDay(
      day({
        followedGroups: [{ slots: [], changes: [change({ kind: 'extra_class', slotId: null })] }],
      }),
    );
    expect(result).toEqual([]);
  });

  it('GRP-F-011 a revoked change no longer shows: the class is back on', () => {
    const [dsa] = effectiveDay(
      day({
        followedGroups: [
          { slots: [groupSlot({})], changes: [change({ revokedAt: '2026-09-14T12:00:00Z' })] },
        ],
      }),
    );
    expect(dsa).toMatchObject({ cancelled: false, change: null });
  });

  it('5.9 a group change follows the personal slot that overrides the group slot', () => {
    const [dsa] = effectiveDay(
      day({
        personalSlots: [
          personalSlot({
            id: 'p-dsa',
            subjectId: 'subject-dsa',
            startsAt: '10:00',
            endsAt: '11:00',
          }),
        ],
        followedGroups: [{ slots: [groupSlot({})], changes: [change({})] }],
      }),
    );
    expect(dsa).toMatchObject({ ref: { id: 'p-dsa' }, cancelled: true });
  });

  it('5.9 a change for a slot that is not in the day view is ignored', () => {
    const result = effectiveDay(
      day({
        followedGroups: [
          {
            slots: [groupSlot({})],
            changes: [
              change({ slotId: 'g-elsewhere' }),
              change({ id: 'no-slot', kind: 'room_change', slotId: null, newRoom: 'B201' }),
            ],
          },
        ],
      }),
    );
    expect(result[0]).toMatchObject({ cancelled: false, change: null, room: 'A105' });
  });

  it('5.9 incomplete change rows leave the class as it is but annotated', () => {
    const [roomless] = effectiveDay(
      day({
        followedGroups: [{ slots: [groupSlot({})], changes: [change({ kind: 'room_change' })] }],
      }),
    );
    expect(roomless).toMatchObject({ room: 'A105', change: { kind: 'room_change' } });
    const [timeless] = effectiveDay(
      day({
        followedGroups: [{ slots: [groupSlot({})], changes: [change({ kind: 'time_change' })] }],
      }),
    );
    expect(timeless).toMatchObject({ startsAt: '10:00', change: { kind: 'time_change' } });
  });

  it('TT-F-002 changes of each followed group apply to that group only', () => {
    const result = effectiveDay(
      day({
        followedGroups: [
          { slots: [groupSlot({})], changes: [] },
          {
            slots: [
              groupSlot({ id: 'g-os', courseId: 'course-os', startsAt: '12:00', endsAt: '13:00' }),
            ],
            changes: [
              change({ slotId: 'g-dsa' }),
              change({ id: 'os-cancel', slotId: 'g-os', courseId: 'course-os' }),
            ],
          },
        ],
      }),
    );
    expect(result.map((entry) => [entry.ref.id, entry.cancelled])).toEqual([
      ['g-dsa', false],
      ['g-os', true],
    ]);
  });

  it('GRP-507 a slot change must name a slot of that course that runs on that date', () => {
    expect(checkChangeSlot({ date: TUESDAY, courseId: 'course-dsa' }, groupSlot({}))).toBeNull();
    expect(checkChangeSlot({ date: '2026-09-16', courseId: 'course-dsa' }, groupSlot({}))).toBe(
      'GRP-507',
    );
    expect(checkChangeSlot({ date: TUESDAY, courseId: 'course-os' }, groupSlot({}))).toBe(
      'GRP-507',
    );
  });
});
