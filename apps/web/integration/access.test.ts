import { userPreferencesDefaults } from '@attendo/db';
import { SYNC_TABLES } from '@attendo/sync';
import { beforeAll, describe, expect, test } from 'vitest';
import { asOwner } from './database';
import { connect, mark, type Device } from './device';
import { onboardedStudent } from './student';

// Whose rows the REST API gives (SEC-S-003, 6.7), asked as anyone can ask it: with the site's
// public key alone, and with a real session of another student. It goes through every table and
// view that the database has, so a new one is checked from its first day.

/** The API's client for tables whose names come from the database. */
type AnyTable = 'profiles';

interface Table {
  name: string;
  /** The column that says whose a row is, if it has one. */
  owner: string | null;
}

let own: Device;
let other: Device;
let tables: Table[];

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
  await engine.sync();
  tables = asOwner<Table>(
    `select json_build_object('name', t.table_name, 'owner', min(c.column_name))
     from information_schema.tables t left join information_schema.columns c
       on c.table_schema = t.table_schema and c.table_name = t.table_name
       and (c.column_name = 'user_id' or (t.table_name = 'profiles' and c.column_name = 'id'))
     where t.table_schema = 'public' group by t.table_name`,
  );
});

/** Every row of the student's that they can read themselves, by table. */
async function ownRows() {
  const personal = tables.filter(({ owner }) => owner !== null);
  const found = await Promise.all(
    personal.map(async ({ name }) => {
      const { data } = await own.supabase.from(name as AnyTable).select('*');
      return [name, data ?? []] as const;
    }),
  );
  return Object.fromEntries(found);
}

describe.each([
  ['a visitor', () => connect()],
  ['another student', () => other.supabase],
])('%s', (_, client) => {
  test('SEC-S-003 reads no row of the student’s, in any table', async () => {
    const mine = await ownRows();
    for (const table of ['profiles', ...SYNC_TABLES]) {
      expect(mine[table], `the student’s own ${table}`).not.toEqual([]);
    }
    const seen = await Promise.all(
      tables.map(async ({ name }) => {
        const { data } = await client()
          .from(name as AnyTable)
          .select('*')
          .limit(1000);
        return [name, JSON.stringify(data).includes(own.userId)] as const;
      }),
    );
    expect(seen.filter(([, found]) => found)).toEqual([]);
  });

  test('SEC-S-003 SEC-S-004 changes, adds and deletes none', async () => {
    const before = await ownRows();
    for (const { name, owner } of tables) {
      if (owner === null) continue;
      const table = () => client().from(name as AnyTable);
      const [row = { [owner]: own.userId }] = before[name] ?? [];
      const column = owner as 'id';
      await table().update({ created_at: '2020-01-01T00:00:00Z' }).eq(column, own.userId);
      await table().delete().eq(column, own.userId);
      const { error } = await table().insert(row as never);
      expect(error, `a new row in ${name}`).toMatchObject({ code: '42501' });
    }
    expect(await ownRows()).toEqual(before);
  });
});
