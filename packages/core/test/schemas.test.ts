import { describe, expect, test } from 'vitest';
import {
  boardCardInputSchema,
  boardColumnInputSchema,
  habitInputSchema,
  reminderInputSchema,
} from '../src/tasks/schemas';

describe('5.8 and 6.4 task input rules', () => {
  test('TSK-F-001 a habit needs a title of at most 80 and at least one weekday', () => {
    expect(habitInputSchema.parse({ title: '  Gym ', weekdays: [5, 1, 5, 3] })).toEqual({
      title: 'Gym',
      weekdays: [1, 3, 5],
    });
    expect(habitInputSchema.safeParse({ title: 'Gym', weekdays: [] }).success).toBe(false);
    expect(habitInputSchema.safeParse({ title: '   ', weekdays: [1] }).success).toBe(false);
    expect(habitInputSchema.safeParse({ title: 'x'.repeat(81), weekdays: [1] }).success).toBe(
      false,
    );
    expect(habitInputSchema.safeParse({ title: 'Gym', weekdays: [0] }).success).toBe(false);
    expect(habitInputSchema.safeParse({ title: 'Gym', weekdays: [8] }).success).toBe(false);
  });

  test('TSK-F-002 a column title is 1 to 40 characters', () => {
    expect(boardColumnInputSchema.safeParse({ title: 'Later' }).success).toBe(true);
    expect(boardColumnInputSchema.safeParse({ title: 'x'.repeat(41) }).success).toBe(false);
  });

  test('TSK-F-002 a card has a title of at most 120, notes of at most 2000 and a real due date', () => {
    expect(boardCardInputSchema.parse({ title: 'Lab record' })).toEqual({
      title: 'Lab record',
      notes: '',
      dueOn: null,
      priority: 'none',
    });
    const ok = { title: 'Lab record', dueOn: '2026-09-30', priority: 'high' };
    expect(boardCardInputSchema.safeParse(ok).success).toBe(true);
    expect(boardCardInputSchema.safeParse({ ...ok, dueOn: '2026-02-30' }).success).toBe(false);
    expect(boardCardInputSchema.safeParse({ ...ok, priority: 'urgent' }).success).toBe(false);
    expect(boardCardInputSchema.safeParse({ ...ok, notes: 'x'.repeat(2001) }).success).toBe(false);
    expect(boardCardInputSchema.safeParse({ ...ok, title: 'x'.repeat(121) }).success).toBe(false);
  });

  test('TSK-F-003 a reminder needs a date; its time is optional and 24-hour', () => {
    expect(reminderInputSchema.parse({ title: 'Pay fees', dueOn: '2026-09-20' })).toEqual({
      title: 'Pay fees',
      dueOn: '2026-09-20',
      remindAt: null,
    });
    const ok = { title: 'Pay fees', dueOn: '2026-09-20', remindAt: '07:30' };
    expect(reminderInputSchema.safeParse(ok).success).toBe(true);
    expect(reminderInputSchema.safeParse({ ...ok, remindAt: '24:00' }).success).toBe(false);
    expect(reminderInputSchema.safeParse({ ...ok, dueOn: undefined }).success).toBe(false);
  });
});
