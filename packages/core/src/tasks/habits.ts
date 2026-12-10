// Spec 5.8 habits (the Checklist tab, TSK-F-001), the Home checklist card (HOME-F-002) and the
// Base mascot's mood (9.7).
import { addDays, isoWeekday, weekOf, type IsoWeekday, type LocalDate } from './local-date';

export interface Habit {
  id: string;
  title: string;
  /** ISO weekdays the habit repeats on; never empty. */
  weekdays: readonly number[];
  position: number;
  /** The local date of `created_at` in the institution's time zone. */
  createdOn: LocalDate;
  archivedAt: string | null;
}

export interface HabitCheckin {
  habitId: string;
  date: LocalDate;
}

/** Ticked dates per habit ID, built once per render with `indexCheckins`. */
export type CheckinIndex = ReadonlyMap<string, ReadonlySet<LocalDate>>;

export const HABIT_STREAK_LOOKBACK_DAYS = 730;

export const EVERY_DAY: readonly IsoWeekday[] = [1, 2, 3, 4, 5, 6, 7];

/** The "Weekdays" shortcut: every day that isn't one of the institution's `weekend_days`. */
export function workingDays(weekendDays: readonly number[]): IsoWeekday[] {
  return EVERY_DAY.filter((day) => !weekendDays.includes(day));
}

/** The weekdays a new habit starts with: today's. */
export function defaultHabitWeekdays(today: LocalDate): IsoWeekday[] {
  return [isoWeekday(today)];
}

export function indexCheckins(checkins: readonly HabitCheckin[]): CheckinIndex {
  const index = new Map<string, Set<LocalDate>>();
  for (const checkin of checkins) {
    const dates = index.get(checkin.habitId) ?? new Set<LocalDate>();
    dates.add(checkin.date);
    index.set(checkin.habitId, dates);
  }
  return index;
}

/** 5.8: a habit is due on a date when the date's weekday is in its set. */
export function isHabitScheduled(habit: Pick<Habit, 'weekdays'>, date: LocalDate): boolean {
  return habit.weekdays.includes(isoWeekday(date));
}

/**
 * 5.8 streak. Counts back from today the scheduled days that were ticked. An unticked today
 * doesn't break it; a missed earlier scheduled day ends it, unless that day is before the habit
 * was created. Looks back at most 730 days, today included.
 */
export function habitStreak(
  habit: Pick<Habit, 'weekdays' | 'createdOn'>,
  ticked: ReadonlySet<LocalDate>,
  today: LocalDate,
): number {
  let streak = 0;
  for (let back = 0; back < HABIT_STREAK_LOOKBACK_DAYS; back += 1) {
    const date = addDays(today, -back);
    if (!isHabitScheduled(habit, date)) continue;
    if (ticked.has(date)) {
      streak += 1;
    } else if (back > 0 && date >= habit.createdOn) {
      break;
    }
  }
  return streak;
}

/**
 * The habits shown for a day: not archived, scheduled that day and created by then, in their
 * drag order.
 */
export function habitsForDay<T extends Habit>(habits: readonly T[], date: LocalDate): T[] {
  return habits
    .filter(
      (habit) =>
        habit.archivedAt === null && habit.createdOn <= date && isHabitScheduled(habit, date),
    )
    .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
}

export interface ChecklistItem<T extends Habit> {
  habit: T;
  ticked: boolean;
  /** The streak as of today, for "4 in a row". */
  streak: number;
}

export interface DayChecklist<T extends Habit> {
  date: LocalDate;
  items: ChecklistItem<T>[];
  done: number;
  total: number;
}

/** TSK-F-001: the selected day's habits with tick state and streaks. */
export function checklistForDay<T extends Habit>(
  habits: readonly T[],
  checkins: CheckinIndex,
  date: LocalDate,
  today: LocalDate,
): DayChecklist<T> {
  const items = habitsForDay(habits, date).map((habit) => {
    const ticked = checkins.get(habit.id) ?? new Set<LocalDate>();
    return { habit, ticked: ticked.has(date), streak: habitStreak(habit, ticked, today) };
  });
  return { date, items, done: items.filter((item) => item.ticked).length, total: items.length };
}

export interface DayProgress {
  date: LocalDate;
  done: number;
  total: number;
}

/** TSK-F-001: the day row's progress dots for the Monday to Sunday week containing `date`. */
export function weekProgress(
  habits: readonly Habit[],
  checkins: CheckinIndex,
  date: LocalDate,
): DayProgress[] {
  return weekOf(date).map((day) => {
    const due = habitsForDay(habits, day);
    const done = due.filter((habit) => checkins.get(habit.id)?.has(day) === true).length;
    return { date: day, done, total: due.length };
  });
}

export const HOME_CHECKLIST_LIMIT = 5;

/** HOME-F-002 Checklist card: up to 5 of today's habits, and "N of M done" over all of them. */
export function homeChecklist<T extends Habit>(
  habits: readonly T[],
  checkins: CheckinIndex,
  today: LocalDate,
): DayChecklist<T> {
  const day = checklistForDay(habits, checkins, today, today);
  return { ...day, items: day.items.slice(0, HOME_CHECKLIST_LIMIT) };
}

export type BaseMood = 'happy' | 'neutral';

/** 9.7: Base is happy when today's checklist is complete, and neutral otherwise or when empty. */
export function baseMood(
  habits: readonly Habit[],
  checkins: CheckinIndex,
  today: LocalDate,
): BaseMood {
  const { done, total } = checklistForDay(habits, checkins, today, today);
  return total > 0 && done === total ? 'happy' : 'neutral';
}
