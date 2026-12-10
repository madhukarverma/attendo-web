import { describe, expect, it } from 'vitest';
import type { DayClass } from '../timetable/types';
import {
  activeChangesOn,
  changeLabel,
  checkChangeDate,
  groupChangeInputSchema,
  showsCancellationPrompt,
  type GroupChange,
} from './changes';

const GROUP = '0190c3a2-7b1e-7c3d-8e4f-5a6b7c8d9e01';
const COURSE = '0190c3a2-7b1e-7c3d-8e4f-5a6b7c8d9e02';
const SLOT = '0190c3a2-7b1e-7c3d-8e4f-5a6b7c8d9e03';

const base = { groupId: GROUP, date: '2026-09-15', courseId: COURSE };

function change(overrides: Partial<GroupChange>): GroupChange {
  return {
    id: 'c1',
    date: '2026-09-15',
    kind: 'cancelled',
    slotId: 's1',
    courseId: 'dsa',
    newStartsAt: null,
    newEndsAt: null,
    newRoom: null,
    note: null,
    createdAt: '2026-09-14T10:00:00Z',
    revokedAt: null,
    ...overrides,
  };
}

function entry(overrides: Partial<DayClass>): DayClass {
  return {
    ref: { table: 'group_timetable_slots', id: 's1' },
    source: 'group',
    subjectId: 'dsa-subject',
    startsAt: '10:00',
    endsAt: '11:00',
    room: 'A105',
    cancelled: false,
    change: null,
    ...overrides,
  };
}

describe('group change input (5.9)', () => {
  it('GRP-F-011 accepts each kind with the fields it needs', () => {
    expect(groupChangeInputSchema.parse({ ...base, kind: 'cancelled', slotId: SLOT })).toEqual({
      ...base,
      kind: 'cancelled',
      slotId: SLOT,
    });
    expect(
      groupChangeInputSchema.parse({
        ...base,
        kind: 'room_change',
        slotId: SLOT,
        newRoom: ' B201 ',
      }).kind,
    ).toBe('room_change');
    const moved = groupChangeInputSchema.parse({
      ...base,
      kind: 'time_change',
      slotId: SLOT,
      newStartsAt: '14:00',
      newEndsAt: '15:00',
      newRoom: 'B201',
    });
    expect(moved).toMatchObject({ newStartsAt: '14:00', newRoom: 'B201' });
    const extra = groupChangeInputSchema.parse({
      ...base,
      kind: 'extra_class',
      newStartsAt: '16:00',
      newEndsAt: '17:00',
      note: '  Make-up class  ',
    });
    expect(extra).toMatchObject({ kind: 'extra_class', note: 'Make-up class' });
  });

  it('GRP-F-011 a blank note becomes null and a note over 200 characters is refused', () => {
    expect(
      groupChangeInputSchema.parse({ ...base, kind: 'cancelled', slotId: SLOT, note: '  ' }).note,
    ).toBeNull();
    expect(
      groupChangeInputSchema.safeParse({
        ...base,
        kind: 'cancelled',
        slotId: SLOT,
        note: 'x'.repeat(201),
      }).success,
    ).toBe(false);
  });

  it('GRP-F-011 refuses missing fields, bad values and unknown keys (SEC-S-007)', () => {
    const refused = [
      { ...base, kind: 'cancelled' },
      { ...base, kind: 'room_change', slotId: SLOT },
      { ...base, kind: 'room_change', slotId: SLOT, newRoom: 'x'.repeat(31) },
      { ...base, kind: 'time_change', slotId: SLOT, newStartsAt: '14:00' },
      { ...base, kind: 'extra_class', newStartsAt: '25:00', newEndsAt: '26:00' },
      { ...base, kind: 'cancelled', slotId: 'not-a-uuid' },
      { ...base, kind: 'cancelled', slotId: SLOT, date: '2026-02-30' },
      { ...base, kind: 'cancelled', slotId: SLOT, revokedAt: null },
      { ...base, kind: 'extra_class', slotId: SLOT, newStartsAt: '16:00', newEndsAt: '17:00' },
      { ...base, kind: 'postponed', slotId: SLOT },
    ];
    for (const input of refused) {
      expect(groupChangeInputSchema.safeParse(input).success).toBe(false);
    }
  });

  it('TT-401 a moved or extra class must start before it ends', () => {
    for (const kind of ['time_change', 'extra_class'] as const) {
      const result = groupChangeInputSchema.safeParse({
        ...base,
        kind,
        ...(kind === 'time_change' ? { slotId: SLOT } : {}),
        newStartsAt: '15:00',
        newEndsAt: '15:00',
      });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]).toMatchObject({ message: 'TT-401', path: ['newEndsAt'] });
    }
  });
});

describe('posting window (decision D10)', () => {
  const window = { today: '2026-09-15', termStartsOn: '2026-08-13', termEndsOn: '2026-12-17' };

  it('GRP-506 allows today to the end of the term', () => {
    expect(checkChangeDate('2026-09-15', window)).toBeNull();
    expect(checkChangeDate('2026-12-17', window)).toBeNull();
  });

  it('GRP-506 refuses past days and days outside the term', () => {
    expect(checkChangeDate('2026-09-14', window)).toBe('GRP-506');
    expect(checkChangeDate('2026-12-18', window)).toBe('GRP-506');
    expect(checkChangeDate('2026-08-12', { ...window, today: '2026-08-01' })).toBe('GRP-506');
  });
});

describe('active changes (decision D4)', () => {
  it('GRP-F-011 a revoked change no longer applies', () => {
    expect(activeChangesOn([change({ revokedAt: '2026-09-14T11:00:00Z' })], '2026-09-15')).toEqual(
      [],
    );
  });

  it('GRP-F-011 only changes for that date apply', () => {
    expect(activeChangesOn([change({ date: '2026-09-16' })], '2026-09-15')).toEqual([]);
  });

  it('GRP-F-011 the latest change for a slot replaces earlier ones', () => {
    const room = change({
      id: 'room',
      kind: 'room_change',
      newRoom: 'B201',
      createdAt: '2026-09-14T09:00:00Z',
    });
    const cancel = change({ id: 'cancel', createdAt: '2026-09-14T12:00:00Z' });
    expect(activeChangesOn([room, cancel], '2026-09-15').map((c) => c.id)).toEqual(['cancel']);
    expect(activeChangesOn([cancel, room], '2026-09-15').map((c) => c.id)).toEqual(['cancel']);
  });

  it('GRP-F-011 every extra class is kept', () => {
    const extras = [
      change({ id: 'e1', kind: 'extra_class', slotId: null }),
      change({ id: 'e2', kind: 'extra_class', slotId: null }),
    ];
    expect(activeChangesOn(extras, '2026-09-15').map((c) => c.id)).toEqual(['e1', 'e2']);
  });
});

describe('change labels (5.9)', () => {
  it('5.9 labels each kind for the day view', () => {
    const annotation = { changeId: 'c1', note: null, previous: null };
    expect(changeLabel(entry({}))).toBeNull();
    expect(
      changeLabel(entry({ cancelled: true, change: { ...annotation, kind: 'cancelled' } })),
    ).toEqual({
      key: 'cancelled',
    });
    expect(
      changeLabel(entry({ room: 'B201', change: { ...annotation, kind: 'room_change' } })),
    ).toEqual({
      key: 'room_changed',
      room: 'B201',
    });
    expect(
      changeLabel(entry({ room: null, change: { ...annotation, kind: 'room_change' } })),
    ).toEqual({
      key: 'room_changed',
      room: '',
    });
    expect(
      changeLabel(entry({ startsAt: '14:00', change: { ...annotation, kind: 'time_change' } })),
    ).toEqual({
      key: 'moved',
      startsAt: '14:00',
    });
    expect(
      changeLabel(entry({ source: 'extra', change: { ...annotation, kind: 'extra_class' } })),
    ).toEqual({
      key: 'extra_class',
    });
  });
});

describe('cancellation prompt', () => {
  const cancelled = entry({
    cancelled: true,
    change: { kind: 'cancelled', changeId: 'c1', note: null, previous: null },
  });
  const today = { date: '2026-09-15', today: '2026-09-15' };

  it('GRP-F-031 shows "Mark as no class?" for a cancelled class that is not marked cancelled', () => {
    expect(showsCancellationPrompt(cancelled, null, today)).toBe(true);
    expect(showsCancellationPrompt(cancelled, { status: 'present' }, today)).toBe(true);
    expect(showsCancellationPrompt(cancelled, { status: 'absent' }, today)).toBe(true);
    expect(
      showsCancellationPrompt(cancelled, null, { date: '2026-09-14', today: '2026-09-15' }),
    ).toBe(true);
  });

  it('GRP-F-031 hides the prompt once the student marked it, for future days and for other classes', () => {
    expect(showsCancellationPrompt(cancelled, { status: 'cancelled' }, today)).toBe(false);
    expect(
      showsCancellationPrompt(cancelled, null, { date: '2026-09-16', today: '2026-09-15' }),
    ).toBe(false);
    expect(showsCancellationPrompt(entry({}), null, today)).toBe(false);
    const moved = entry({
      change: { kind: 'time_change', changeId: 'c2', note: null, previous: null },
    });
    expect(showsCancellationPrompt(moved, null, today)).toBe(false);
  });
});
