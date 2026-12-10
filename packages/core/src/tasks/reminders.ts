// Spec 5.8 reminder agenda (the Reminders tab, TSK-F-003) and the Home reminders card
// (HOME-F-002). The `reminders` table itself arrives in Stage 5.
import type { LocalDate } from './local-date';

export interface Reminder {
  id: string;
  title: string;
  dueOn: LocalDate;
  /** Postgres `time`: "HH:mm" or "HH:mm:ss"; null when the reminder has no time. */
  remindAt: string | null;
  doneAt: string | null;
  /** ISO timestamp of `created_at`. */
  createdAt: string;
}

export interface ReminderAgenda<T extends Reminder> {
  overdue: T[];
  today: T[];
  upcoming: T[];
  done: T[];
}

function timeKey(time: string | null): string {
  if (time === null) return '~'; // sorts after every digit, so no time comes last
  return time.length === 5 ? `${time}:00` : time;
}

function compareText(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/** 5.8: by dueOn, then remindAt (no time last), then created time. */
export function compareReminders(a: Reminder, b: Reminder): number {
  return (
    compareText(a.dueOn, b.dueOn) ||
    compareText(timeKey(a.remindAt), timeKey(b.remindAt)) ||
    Date.parse(a.createdAt) - Date.parse(b.createdAt) ||
    compareText(a.id, b.id)
  );
}

function isDone(reminder: Reminder): boolean {
  return reminder.doneAt !== null;
}

/**
 * 5.8 agenda groups:
 * - Overdue: open, due before today.
 * - Today: all of today's, open first, then done.
 * - Upcoming: open, due after today.
 * - Done: done and not today, newest first (the group order reversed).
 */
export function reminderAgenda<T extends Reminder>(
  reminders: readonly T[],
  today: LocalDate,
): ReminderAgenda<T> {
  const sorted = [...reminders].sort(compareReminders);
  const todays = sorted.filter((reminder) => reminder.dueOn === today);
  return {
    overdue: sorted.filter((reminder) => !isDone(reminder) && reminder.dueOn < today),
    today: [...todays.filter((reminder) => !isDone(reminder)), ...todays.filter(isDone)],
    upcoming: sorted.filter((reminder) => !isDone(reminder) && reminder.dueOn > today),
    done: sorted.filter((reminder) => isDone(reminder) && reminder.dueOn !== today).reverse(),
  };
}

export const HOME_REMINDERS_LIMIT = 3;

/** HOME-F-002 Reminders card: the next 3 open reminders due today or later. */
export function nextReminders<T extends Reminder>(reminders: readonly T[], today: LocalDate): T[] {
  return reminders
    .filter((reminder) => !isDone(reminder) && reminder.dueOn >= today)
    .sort(compareReminders)
    .slice(0, HOME_REMINDERS_LIMIT);
}
