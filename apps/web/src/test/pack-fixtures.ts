import type { Database } from '@attendo/db';
import type { SupabaseClient } from '@supabase/supabase-js';

// A small NIT Trichy MCA pack (as seed/ has it) and a stand-in for supabase-js's query builder:
// eq, in, is, order, single and a head count, enough for the onboarding and academics queries.
// Tests only.

type Row = Record<string, unknown>;

export const NITT = '0194f3a2-7c1e-7d3b-9a4f-000000000001';
export const HIDDEN = '0194f3a2-7c1e-7d3b-9a4f-000000000002';
export const MCA = '0194f3a2-7c1e-7d3b-9a4f-000000000010';
export const SEM1_TERM = '0194f3a2-7c1e-7d3b-9a4f-000000000020';
export const SEM2_TERM = '0194f3a2-7c1e-7d3b-9a4f-000000000021';
export const USER = '0194f3a2-7c1e-7d3b-9a4f-0000000000aa';
export const SLOT = '0194f3a2-7c1e-7d3b-9a4f-000000000030';

export function pack(profile: Row, subjects: Row[] = []): Record<string, Row[]> {
  return {
    profiles: [{ id: USER, ...profile }],
    institutions: [
      {
        id: NITT,
        name: 'NIT Tiruchirappalli',
        status: 'active',
        timezone: 'Asia/Kolkata',
        weekend_days: [6, 7],
        min_attendance_percent: 75,
      },
      {
        id: HIDDEN,
        name: 'A college not open yet',
        status: 'hidden',
        timezone: 'Asia/Kolkata',
        weekend_days: [6, 7],
        min_attendance_percent: 80,
      },
    ],
    programmes: [{ id: MCA, name: 'Master of Computer Applications', institution_id: NITT }],
    terms: [
      {
        id: SEM1_TERM,
        programme_id: MCA,
        name: 'July 2026 session',
        semester_number: 1,
        session: '2026-07',
        starts_on: '2026-08-13',
        ends_on: '2026-12-17',
        status: 'published',
      },
      {
        id: SEM2_TERM,
        programme_id: MCA,
        name: 'January 2027 session',
        semester_number: 2,
        session: '2027-01',
        starts_on: '2027-01-04',
        ends_on: '2027-05-14',
        status: 'published',
      },
    ],
    courses: [
      course('c1', 'CA701', 'Data Structures', 'DS', 'theory', 1),
      course('c2', 'CA705', 'Data Structures Lab', 'DS Lab', 'lab', 1),
      course('c3', 'CA799', 'Mini Project', 'Project', 'other', 1),
      course('c4', 'CA751', 'Data Mining', 'DM', 'elective', null, 'A'),
      course('c5', 'CA752', 'Cloud Computing', 'CC', 'elective', null, 'A'),
      course('c6', 'CA801', 'Compilers', 'CD', 'theory', 2),
    ],
    elective_slots: [
      {
        id: SLOT,
        programme_id: MCA,
        semester_number: 1,
        name: 'Elective-I',
        elective_group: 'A',
        credits: 3,
      },
    ],
    subjects,
  };
}

function course(
  suffix: string,
  code: string,
  name: string,
  shortName: string,
  type: string,
  semester: number | null,
  group: string | null = null,
): Row {
  return {
    id: `0194f3a2-7c1e-7d3b-9a4f-0000000000${suffix}`,
    programme_id: MCA,
    code,
    name,
    short_name: shortName,
    type,
    semester_number: semester,
    lecture_hours: type === 'lab' ? 3 : 4,
    credits: type === 'other' ? 2 : 3,
    elective_group: group,
  };
}

/** supabase-js as far as queries.ts uses it; `fail` makes one table's query error. */
export function fakeSupabase(tables: Record<string, Row[]>, fail?: string) {
  return {
    from(table: string) {
      let rows = [...(tables[table] ?? [])];
      let single = false;
      let head = false;
      const builder = {
        select(_columns: string, options?: { head?: boolean }) {
          head = options?.head ?? false;
          return builder;
        },
        eq(column: string, value: unknown) {
          rows = rows.filter((row) => row[column] === value);
          return builder;
        },
        in(column: string, values: unknown[]) {
          rows = rows.filter((row) => values.includes(row[column]));
          return builder;
        },
        is(column: string, value: unknown) {
          rows = rows.filter((row) => (row[column] ?? null) === value);
          return builder;
        },
        order() {
          return builder;
        },
        single() {
          single = true;
          return builder;
        },
        then<A, B>(
          resolve: (value: { data: unknown; error: Error | null; count: number | null }) => A,
          reject?: (reason: unknown) => B,
        ) {
          const result =
            fail === table
              ? { data: null, error: new Error('query failed'), count: null }
              : head
                ? { data: null, error: null, count: rows.length }
                : { data: single ? (rows[0] ?? null) : rows, error: null, count: null };
          return Promise.resolve(result).then(resolve, reject);
        },
      };
      return builder;
    },
  } as unknown as SupabaseClient<Database>;
}
