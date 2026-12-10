import { describe, expect, test } from 'vitest';
import {
  compareReminders,
  nextReminders,
  reminderAgenda,
  type Reminder,
} from '../src/tasks/reminders';

const TODAY = '2026-09-15';

function reminder(id: string, dueOn: string, overrides: Partial<Reminder> = {}): Reminder {
  return {
    id,
    title: id,
    dueOn,
    remindAt: null,
    doneAt: null,
    createdAt: '2026-09-01T10:00:00Z',
    ...overrides,
  };
}

const ids = (rows: readonly Reminder[]) => rows.map((row) => row.id);

describe('TSK-F-003 5.8 reminder agenda', () => {
  const rows = [
    reminder('late-open', '2026-09-10'),
    reminder('late-done', '2026-09-10', { doneAt: '2026-09-11T08:00:00Z' }),
    reminder('today-done', TODAY, { remindAt: '08:00', doneAt: '2026-09-15T02:00:00Z' }),
    reminder('today-untimed', TODAY),
    reminder('today-9', TODAY, { remindAt: '09:00:00' }),
    reminder('today-7', TODAY, { remindAt: '07:30' }),
    reminder('soon', '2026-09-16'),
    reminder('soon-early-done', '2026-09-20', { doneAt: '2026-09-12T08:00:00Z' }),
    reminder('later', '2026-10-01', { remindAt: '18:00' }),
  ];

  test('TSK-F-003 5.8 groups into Overdue, Today, Upcoming and Done', () => {
    const agenda = reminderAgenda(rows, TODAY);
    expect(ids(agenda.overdue)).toEqual(['late-open']);
    expect(ids(agenda.today)).toEqual(['today-7', 'today-9', 'today-untimed', 'today-done']);
    expect(ids(agenda.upcoming)).toEqual(['soon', 'later']);
    expect(ids(agenda.done)).toEqual(['soon-early-done', 'late-done']);
  });

  test('TSK-F-003 5.8 within a group: dueOn, then remindAt with no time last, then created time', () => {
    const tied = [
      reminder('second', '2026-09-20', { createdAt: '2026-09-02T00:00:00Z' }),
      reminder('timed', '2026-09-20', { remindAt: '23:59' }),
      reminder('first', '2026-09-20', { createdAt: '2026-09-01T00:00:00+05:30' }),
      reminder('earlier-day', '2026-09-19'),
    ];
    expect(ids(reminderAgenda(tied, TODAY).upcoming)).toEqual([
      'earlier-day',
      'timed',
      'first',
      'second',
    ]);
  });

  test('TSK-F-003 "HH:mm" and "HH:mm:ss" times compare as the same time', () => {
    const short = reminder('b', TODAY, { remindAt: '09:00' });
    const long = reminder('a', TODAY, { remindAt: '09:00:00' });
    expect(compareReminders(short, long)).toBeGreaterThan(0);
    expect(compareReminders(long, long)).toBe(0);
  });

  test('HOME-F-002 the reminders card shows the next 3 open reminders from today on', () => {
    expect(ids(nextReminders(rows, TODAY))).toEqual(['today-7', 'today-9', 'today-untimed']);
    expect(ids(nextReminders(rows, '2026-09-17'))).toEqual(['later']);
  });
});
