// Rows and databases for tests. Not exported from the package.
import { userPreferencesDefaults } from '@attendo/db';
import { attendanceMarkId, fixedClock, newId, type Clock } from '@attendo/core';
import { SyncDatabase } from '../db';
import type { RowInput } from '../local-write';

export const USER = '0190d6a2-0000-7000-8000-0000000000a1';

let counter = 0;

/** A fresh, empty database with a name no other test uses. */
export function freshDatabase(): SyncDatabase {
  counter += 1;
  return new SyncDatabase(`test-${String(counter)}-${newId()}`);
}

/** A clock that can be moved forward, starting at TEST_NOW. */
export function movableClock(): Clock & { advance(ms: number): void } {
  let at = fixedClock().now().getTime();
  return {
    now: () => new Date(at),
    advance(ms: number) {
      at += ms;
    },
  };
}

export function subjectInput(
  overrides: Partial<RowInput<'subjects'>> = {},
  clock: Clock = fixedClock(),
): RowInput<'subjects'> {
  return {
    id: newId(clock),
    user_id: USER,
    term_id: null,
    course_id: null,
    name: 'Data Structures',
    code: 'CA711',
    type: 'theory',
    target_percent: 75,
    lecture_hours: 45,
    credits: 3,
    color_index: 0,
    archived_at: null,
    deleted_at: null,
    ...overrides,
  };
}

/** A present mark of one session, on the day of TEST_NOW unless the overrides say otherwise. */
export function markInput(
  subjectId: string,
  overrides: Partial<Omit<RowInput<'attendance_marks'>, 'id' | 'subject_id'>> = {},
): RowInput<'attendance_marks'> {
  const mark = {
    user_id: USER,
    date: '2026-09-15',
    status: 'present' as const,
    sessions: 1 as const,
    deleted_at: null,
    ...overrides,
    subject_id: subjectId,
  };
  return { ...mark, id: attendanceMarkId(mark.user_id, subjectId, mark.date) };
}

export function preferencesInput(
  overrides: Partial<RowInput<'user_preferences'>> = {},
): RowInput<'user_preferences'> {
  return {
    id: USER,
    user_id: USER,
    deleted_at: null,
    ...userPreferencesDefaults(),
    ...overrides,
  };
}
