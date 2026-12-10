import { describe, expect, test } from 'vitest';
import {
  baseMood,
  checklistForDay,
  defaultHabitWeekdays,
  EVERY_DAY,
  habitStreak,
  habitsForDay,
  homeChecklist,
  indexCheckins,
  isHabitScheduled,
  weekProgress,
  workingDays,
  type Habit,
} from '../src/tasks/habits';
import { addDays } from '../src/tasks/local-date';

const TODAY = '2026-09-15'; // Tuesday, the 14.3 fixed clock

function habit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: 'h1',
    title: 'Revise notes',
    weekdays: [1, 3, 5],
    position: 0,
    createdOn: '2026-08-25', // three weeks before TODAY
    archivedAt: null,
    ...overrides,
  };
}

describe('TSK-F-001 5.8 habit streaks', () => {
  const lastWeek = ['2026-09-07', '2026-09-09', '2026-09-11'];

  test('TSK-F-001 5.8 Mon/Wed/Fri vector: ticked last week and this Monday, today Tuesday, streak 4', () => {
    const ticked = new Set([...lastWeek, '2026-09-14']);
    expect(habitStreak(habit(), ticked, TODAY)).toBe(4);
  });

  test('TSK-F-001 5.8 same habit with last Wednesday unticked: streak 2', () => {
    const ticked = new Set(['2026-09-07', '2026-09-11', '2026-09-14']);
    expect(habitStreak(habit(), ticked, TODAY)).toBe(2);
  });

  test('TSK-F-001 5.8 an unticked today does not break the streak', () => {
    const daily = habit({ weekdays: EVERY_DAY });
    expect(habitStreak(daily, new Set(['2026-09-14', '2026-09-13']), TODAY)).toBe(2);
  });

  test('TSK-F-001 5.8 a ticked today counts', () => {
    const daily = habit({ weekdays: EVERY_DAY });
    expect(habitStreak(daily, new Set([TODAY, '2026-09-14']), TODAY)).toBe(2);
  });

  test('TSK-F-001 5.8 days before the habit was created do not count against it', () => {
    const newer = habit({ createdOn: '2026-09-09' });
    const ticked = new Set(['2026-09-09', '2026-09-11', '2026-09-14']);
    expect(habitStreak(newer, ticked, TODAY)).toBe(3);
  });

  test('TSK-F-001 5.8 a habit created today has no streak yet', () => {
    expect(habitStreak(habit({ createdOn: TODAY, weekdays: [2] }), new Set(), TODAY)).toBe(0);
  });

  test('TSK-F-001 5.8 the streak looks back at most 730 days', () => {
    const daily = habit({ weekdays: EVERY_DAY, createdOn: '2020-01-01' });
    const ticked = new Set(Array.from({ length: 800 }, (_, back) => addDays(TODAY, -back)));
    expect(habitStreak(daily, ticked, TODAY)).toBe(730);
  });
});

describe('TSK-F-001 checklist days', () => {
  test('TSK-F-001 5.8 a habit is due when the weekday is in its set', () => {
    expect(isHabitScheduled(habit(), '2026-09-14')).toBe(true);
    expect(isHabitScheduled(habit(), TODAY)).toBe(false);
  });

  test('TSK-F-001 the day shows scheduled, unarchived habits created by then, in drag order', () => {
    const habits = [
      habit({ id: 'b', position: 1, weekdays: [2] }),
      habit({ id: 'a', position: 1, weekdays: [2] }),
      habit({ id: 'first', position: 0, weekdays: [2] }),
      habit({ id: 'archived', weekdays: [2], archivedAt: '2026-09-01T00:00:00Z' }),
      habit({ id: 'later', weekdays: [2], createdOn: '2026-09-16' }),
      habit({ id: 'monday', weekdays: [1] }),
    ];
    expect(habitsForDay(habits, TODAY).map((row) => row.id)).toEqual(['first', 'a', 'b']);
  });

  test('TSK-F-001 the selected day lists tick state and the streak as of today', () => {
    const habits = [habit({ id: 'mwf' }), habit({ id: 'daily', position: 1, weekdays: EVERY_DAY })];
    const checkins = indexCheckins([
      { habitId: 'mwf', date: '2026-09-14' },
      { habitId: 'mwf', date: '2026-09-11' },
      { habitId: 'daily', date: '2026-09-15' },
    ]);
    const monday = checklistForDay(habits, checkins, '2026-09-14', TODAY);
    expect(monday.done).toBe(1);
    expect(monday.total).toBe(2);
    expect(monday.items.map((item) => [item.habit.id, item.ticked, item.streak])).toEqual([
      ['mwf', true, 2],
      ['daily', false, 1],
    ]);
  });

  test('TSK-F-001 the week row has a progress dot per day, Monday first', () => {
    const habits = [habit({ id: 'mwf' })];
    const checkins = indexCheckins([{ habitId: 'mwf', date: '2026-09-14' }]);
    const week = weekProgress(habits, checkins, TODAY);
    expect(week).toHaveLength(7);
    expect(week[0]).toEqual({ date: '2026-09-14', done: 1, total: 1 });
    expect(week[1]).toEqual({ date: '2026-09-15', done: 0, total: 0 });
    expect(week[2]).toEqual({ date: '2026-09-16', done: 0, total: 1 });
  });

  test('TSK-F-001 "Weekdays" skips the institution weekend; a new task starts with today', () => {
    expect(workingDays([6, 7])).toEqual([1, 2, 3, 4, 5]);
    expect(workingDays([5])).toEqual([1, 2, 3, 4, 6, 7]);
    expect(defaultHabitWeekdays(TODAY)).toEqual([2]);
  });

  test('TSK-F-001 indexCheckins groups dates per habit', () => {
    const index = indexCheckins([
      { habitId: 'a', date: '2026-09-14' },
      { habitId: 'a', date: '2026-09-15' },
      { habitId: 'b', date: '2026-09-15' },
    ]);
    expect([...(index.get('a') ?? [])]).toEqual(['2026-09-14', '2026-09-15']);
    expect(index.get('b')?.size).toBe(1);
  });
});

describe('HOME-F-002 checklist card and the Base mascot', () => {
  const six = Array.from({ length: 6 }, (_, position) =>
    habit({ id: `h${String(position)}`, position, weekdays: [2] }),
  );

  test('HOME-F-002 shows up to 5 of today\'s habits and "N of M done" over all of them', () => {
    const checkins = indexCheckins([{ habitId: 'h5', date: TODAY }]);
    const card = homeChecklist(six, checkins, TODAY);
    expect(card.items).toHaveLength(5);
    expect(card.done).toBe(1);
    expect(card.total).toBe(6);
  });

  test("9.7 Base is happy only when today's checklist is complete", () => {
    const all = indexCheckins(six.map((row) => ({ habitId: row.id, date: TODAY })));
    const some = indexCheckins([{ habitId: 'h0', date: TODAY }]);
    expect(baseMood(six, all, TODAY)).toBe('happy');
    expect(baseMood(six, some, TODAY)).toBe('neutral');
    expect(baseMood([], all, TODAY)).toBe('neutral');
  });
});
