import { attendanceMarkId } from '@attendo/core';
import { describe, expect, test } from 'vitest';
import { attendanceMarkRowSchema } from './attendance-marks';
import { subjectRowSchema } from './subjects';
import { userPreferencesDefaults, userPreferencesRowSchema } from './user-preferences';

const USER_PREFERENCES_DEFAULTS = userPreferencesDefaults();

const USER = '0190d6a2-0000-7000-8000-000000000001';

const subject = {
  id: '0190d6a2-1111-7000-8000-000000000001',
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
  client_updated_at: '2026-09-15T03:30:00.000Z',
  deleted_at: null,
} as const;

const preferences = {
  id: USER,
  user_id: USER,
  client_updated_at: '2026-09-15T03:30:00.000Z',
  deleted_at: null,
  ...USER_PREFERENCES_DEFAULTS,
};

describe('SEC-S-007 subject rows match the database checks', () => {
  test('a row the device made, and one the server sent back, are both accepted', () => {
    expect(subjectRowSchema.parse(subject)).toEqual(subject);
    const fromServer = {
      ...subject,
      // to_jsonb writes timestamps with an offset and microseconds.
      client_updated_at: '2026-09-15T03:30:00+00:00',
      updated_at: '2026-09-15T03:30:01.123456+00:00',
      created_at: '2026-09-15T03:30:01.123456+00:00',
      sync_seq: 42,
    };
    expect(subjectRowSchema.safeParse(fromServer).success).toBe(true);
  });

  test.each([
    ['an unknown key', { extra: true }],
    ['a name over 80 characters', { name: 'x'.repeat(81) }],
    ['a blank name', { name: '   ' }],
    ['a code over 12 characters', { code: 'C'.repeat(13) }],
    ['an unknown type', { type: 'elective' }],
    ['a target of 0', { target_percent: 0 }],
    ['a target of 101', { target_percent: 101 }],
    ['a colour of 8', { color_index: 8 }],
    ['credits with two decimals', { credits: 3.25 }],
    ['credits of 100', { credits: 100 }],
    ['a timestamp without an offset', { client_updated_at: '2026-09-15T03:30:00' }],
    ['an ID that is not a UUID', { id: 'subject-1' }],
  ])('%s is refused', (_label, change) => {
    expect(subjectRowSchema.safeParse({ ...subject, ...change }).success).toBe(false);
  });

  test('a name counts code points like char_length: 80 astral letters fit', () => {
    expect(subjectRowSchema.safeParse({ ...subject, name: '𝔸'.repeat(80) }).success).toBe(true);
    expect(subjectRowSchema.safeParse({ ...subject, credits: 3.5 }).success).toBe(true);
  });
});

describe('SEC-S-007 mark rows match the database checks and sync_push (D2)', () => {
  const mark = {
    id: attendanceMarkId(USER, subject.id, '2026-09-15'),
    user_id: USER,
    subject_id: subject.id,
    date: '2026-09-15',
    status: 'present',
    sessions: 2,
    client_updated_at: '2026-09-15T03:30:00.000Z',
    deleted_at: null,
  };
  // The same mark on another day, under the ID that day gives it.
  const on = (date: string) => ({
    date,
    id: attendanceMarkId(USER, subject.id, date),
  });

  test('a mark the device made, one the server sent back, and a cleared one are accepted', () => {
    expect(attendanceMarkRowSchema.parse(mark)).toEqual(mark);
    const fromServer = {
      ...mark,
      deleted_at: '2026-09-15T04:00:00.123456+00:00',
      updated_at: '2026-09-15T04:00:00.123456+00:00',
      created_at: '2026-09-15T03:30:01.123456+00:00',
      sync_seq: 42,
    };
    expect(attendanceMarkRowSchema.safeParse(fromServer).success).toBe(true);
    expect(attendanceMarkRowSchema.safeParse({ ...mark, ...on('2000-01-01') }).success).toBe(true);
    const noClass = { ...mark, status: 'cancelled', sessions: 1 };
    expect(attendanceMarkRowSchema.safeParse(noClass).success).toBe(true);
  });

  test.each([
    ['an unknown key', '', { note: 'late' }],
    ['an unknown status', 'status', { status: 'late' }],
    ['no sessions', 'sessions', { sessions: 0 }],
    ['three sessions', 'sessions', { sessions: 3 }],
    ['"No class" with 2 sessions', 'sessions', { status: 'cancelled' }],
    ['a day before 2000', 'date', on('1999-12-31')],
    ['a day that does not exist', 'date', { date: '2026-02-30' }],
    ['a time in place of a day', 'date', { date: '2026-09-15T00:00:00Z' }],
    ['the ID of another day', 'id', { date: '2026-09-16' }],
    ['the ID of another subject', 'id', { subject_id: '0190d6a2-1111-7000-8000-000000000002' }],
    ['the ID of another student', 'id', { user_id: '0190d6a2-0000-7000-8000-000000000002' }],
    ['a subject ID that is not a UUID', 'subject_id', { subject_id: 'dsa' }],
  ])('%s is refused (%s)', (_label, field, change) => {
    const { error } = attendanceMarkRowSchema.safeParse({ ...mark, ...change });
    expect(error?.issues.map(({ path }) => path.join('.'))).toContain(field);
  });
});

describe('SEC-S-007 preference rows match 6.1 and 6.6', () => {
  test('the defaults make a valid row, with the theme on Match device (D3)', () => {
    expect(userPreferencesRowSchema.parse(preferences).theme).toBe('system');
  });

  test.each([
    ['an ID that is not the user', { id: '0190d6a2-0000-7000-8000-000000000002' }],
    ['an unknown theme', { theme: 'neon' }],
    ['a font from Stage 9', { font: 'roboto' }],
    ['an unknown motion mode', { motion_mode: 'fast' }],
    [
      'a reminder lead time of 7 minutes',
      {
        notification_prefs: {
          ...USER_PREFERENCES_DEFAULTS.notification_prefs,
          class_start: { enabled: true, minutes_before: 7 },
        },
      },
    ],
    [
      'quiet hours that are not HH:MM',
      {
        notification_prefs: {
          ...USER_PREFERENCES_DEFAULTS.notification_prefs,
          quiet_hours: { enabled: true, from: '10pm', to: '07:00' },
        },
      },
    ],
    [
      'an unknown key inside a JSON value',
      { focus_settings: { ...USER_PREFERENCES_DEFAULTS.focus_settings, sound: 'bell' } },
    ],
    [
      'a focus length of 0',
      { focus_settings: { ...USER_PREFERENCES_DEFAULTS.focus_settings, focus: 0 } },
    ],
    ['an unknown Home card', { home_layout: { order: ['weather'], hidden: [] } }],
    ['a Home card listed twice', { home_layout: { order: ['focus', 'focus'], hidden: [] } }],
  ])('%s is refused', (_label, change) => {
    expect(userPreferencesRowSchema.safeParse({ ...preferences, ...change }).success).toBe(false);
  });
});
