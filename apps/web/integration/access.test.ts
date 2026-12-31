import { newId } from '@attendo/core';
import { userPreferencesDefaults } from '@attendo/db';
import { beforeAll, describe, expect, test } from 'vitest';
import { asOwner } from './database';
import { connect, mark, syncAll, type Device } from './device';
import { onboardedStudent } from './student';

// Whose rows the REST API gives (SEC-S-003, 6.7), asked as anyone can ask it: with the site's
// public key alone, and with a real session of another student.

/** The tables with rows of a student's, by the column that says whose. Each needs one in `beforeAll`. */
const PERSONAL: Record<string, string> = {
  attendance_marks: 'user_id',
  ical_tokens: 'user_id',
  personal_events: 'user_id',
  platform_roles: 'user_id',
  profiles: 'id',
  subjects: 'user_id',
  sync_applied_ops: 'user_id',
  timetable_slots: 'user_id',
  user_preferences: 'user_id',
};

/** What anyone may ask of a table, where that isn't all of it: a calendar link's hash is never read back. */
const COLUMNS: Record<string, string> = { ical_tokens: 'user_id, created_at, last_used_at' };

/**
 * What students may change through the API in a row of their own: only its owner stands between it
 * and another student. The rest of a student's rows change only through functions.
 */
const CHANGES: Record<string, Record<string, string>> = {
  ical_tokens: { token_hash: 'f'.repeat(64) },
  profiles: { display_name: 'Mallory' },
};

/** Those whose rows a student can't see either, or has none in. */
const UNSEEN = ['platform_roles', 'sync_applied_ops'];

/** The college's data, and what the staff and the jobs keep. */
const SHARED = [
  'audit_log',
  'audit_log_actions',
  'calendar_events',
  'course_outcomes',
  'course_units',
  'courses',
  'elective_slots',
  'feature_flags',
  'grading_schemes',
  'institutions',
  'job_runs',
  'pack_versions',
  'programmes',
  'terms',
];

/** The API's client, for the names above. */
type AnyTable = 'profiles';

let own: Device;
let other: Device;

beforeAll(async () => {
  const [student, neighbour] = await Promise.all([onboardedStudent('DSA'), onboardedStudent('OS')]);
  own = student.device;
  other = neighbour.device;
  const { userId, engine } = own;
  for (const { id } of student.subjects) {
    await engine.save('attendance_marks', mark(own, id, '2026-11-02'));
  }
  await engine.save('user_preferences', {
    ...userPreferencesDefaults(),
    id: userId,
    user_id: userId,
    deleted_at: null,
  });
  await syncAll(own);
  // The engine doesn't know these two tables yet, so they go straight to the server.
  const [first] = student.subjects;
  const rows = {
    timetable_slots: { subject_id: first?.id, weekday: 1, starts_at: '09:00', ends_at: '10:00' },
    personal_events: {
      starts_on: '2026-11-02',
      ends_on: '2026-11-02',
      kind: 'exam',
      title: 'Quiz',
    },
  };
  const { data: answers } = await own.supabase.rpc('sync_push', {
    ops: Object.entries(rows).map(([table, row]) => ({
      opId: newId(),
      table,
      op: 'upsert',
      row: { ...row, id: newId(), user_id: userId, client_updated_at: '2026-11-02T09:00:00Z' },
    })),
  });
  expect(answers).toMatchObject([{ status: 'applied' }, { status: 'applied' }]);
  const { error } = await own.supabase
    .from('ical_tokens')
    .insert({ user_id: userId, token_hash: userId.replaceAll('-', '').repeat(2) });
  expect(error).toBeNull();
});

/** Every row of the student's that they can read themselves, by table. */
async function ownRows() {
  const found = await Promise.all(
    Object.entries(PERSONAL).map(async ([name, owner]) => {
      const { data } = await own.supabase
        .from(name as AnyTable)
        .select((COLUMNS[name] ?? '*') as '*')
        .eq(owner as 'id', own.userId);
      return [name, data ?? []] as const;
    }),
  );
  return Object.fromEntries(found);
}

test('SEC-S-003 every table and view of the database is one that these tests know', async () => {
  const names = asOwner<string>(
    "select to_json(table_name) from information_schema.tables where table_schema = 'public'",
  );
  expect(names.sort()).toEqual([...Object.keys(PERSONAL), ...SHARED].sort());
  const unread = Object.entries(await ownRows()).filter(([, rows]) => rows.length === 0);
  expect(unread.map(([name]) => name).sort()).toEqual(UNSEEN);
});

describe.each([
  ['a visitor', () => connect()],
  ['another student', () => other.supabase],
])('%s', (_, client) => {
  test('SEC-S-003 reads no row of the student’s, in any table', async () => {
    const seen = await Promise.all(
      [...Object.keys(PERSONAL), ...SHARED].map(async (name) => {
        const all = client()
          .from(name as AnyTable)
          .select((COLUMNS[name] ?? '*') as '*');
        const owner = PERSONAL[name];
        const { data } = await (owner === undefined ? all : all.eq(owner as 'id', own.userId));
        return [name, JSON.stringify(data).includes(own.userId)] as const;
      }),
    );
    expect(seen.filter(([, found]) => found)).toEqual([]);
  });

  test('SEC-S-003 SEC-S-004 changes, adds and deletes none', async () => {
    const before = await ownRows();
    for (const [name, owner] of Object.entries(PERSONAL)) {
      const table = () => client().from(name as AnyTable);
      const column = owner as 'id';
      const change = CHANGES[name] ?? { [owner]: other.userId };
      const [found = { [owner]: own.userId }] = before[name] ?? [];
      const row = name === 'ical_tokens' ? { user_id: own.userId, ...change } : found;
      await table()
        .update(change as { display_name: string })
        .eq(column, own.userId);
      await table().delete().eq(column, own.userId);
      const { error } = await table().insert(row as never);
      expect(error, `a new row in ${name}`).toMatchObject({ code: '42501' });
    }
    expect(await ownRows()).toEqual(before);
  });
});
