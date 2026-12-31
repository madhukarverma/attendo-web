import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fakeSupabase,
  MCA,
  NITT,
  pack,
  SEM1_TERM,
  SEM2_TERM,
  USER,
} from '../../test/pack-fixtures';

// Spec 4.6 (Stage 2 clarification t): what the browser asks the server for as shared data, only
// ever as the page's own student (4.4.9).

vi.hoisted(() => {
  // The onboarding module's entry (its loadCourses) also brings its pages, which read the public
  // variables.
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'ci-placeholder-anon-key-not-a-secret');
});
const session = vi.hoisted(() => ({ userId: null as string | null }));
vi.mock('../../lib/supabase/session-user', () => ({ sessionUserId: () => session.userId }));
const server = vi.hoisted(() => ({ client: vi.fn() }));
vi.mock('../../lib/supabase/browser', () => ({ createSupabaseBrowserClient: server.client }));

const { fetchCollege, fetchStudent, fetchTerms } = await import('./student-data');
const { TryLaterError } = await import('../../lib/supabase/rows');

const profile = {
  display_name: 'Asha Rao',
  institution_id: NITT,
  programme_id: MCA,
  term: { id: 'sem-3', semester_number: 3, starts_on: '2027-08-12', ends_on: '2027-12-16' },
};

beforeEach(() => {
  session.userId = USER;
  server.client.mockReset();
  server.client.mockImplementation(() => fakeSupabase(pack(profile)));
});

// These shapes are kept on students' devices: a change to either takes one more on SHAPE in
// lib/sync/shared-data.ts, so that no page reads the old one.
describe('4.6 the shapes kept on the device', () => {
  it('4.6 the student: their name, college, programme and current term', async () => {
    expect(await fetchStudent(USER)).toEqual({
      displayName: 'Asha Rao',
      institutionId: NITT,
      programmeId: MCA,
      term: { id: 'sem-3', semester: 3, startsOn: '2027-08-12', endsOn: '2027-12-16' },
    });
  });

  it("4.6 the college's rules, and its programme's courses (6.2)", async () => {
    const { courses, ...rules } = await fetchCollege(USER, NITT, MCA);
    expect(rules).toEqual({
      timezone: 'Asia/Kolkata',
      weekendDays: [6, 7],
      minAttendancePercent: 75,
    });
    expect(courses.map((course) => course.code)).toEqual([
      'CA701',
      'CA705',
      'CA799',
      'CA751',
      'CA752',
      'CA801',
    ]);
    expect(courses[3]).toEqual({
      id: '0194f3a2-7c1e-7d3b-9a4f-0000000000c4',
      code: 'CA751',
      name: 'Data Mining',
      shortName: 'DM',
      type: 'elective',
      semesterNumber: null,
      lectureHours: 4,
      credits: 3,
      electiveGroup: 'A',
    });
  });
});

describe('ACAD-F-002 the terms to move to, also kept on the device', () => {
  it("6.2 only the student's programme's, and only the published ones", async () => {
    const terms = await fetchTerms(USER, MCA);
    expect(terms.map(({ id }) => id)).toEqual([SEM1_TERM, SEM2_TERM]);
    expect(terms[1]).toEqual({
      id: SEM2_TERM,
      programmeId: MCA,
      name: 'January 2027 session',
      semesterNumber: 2,
      session: '2027-01',
      startsOn: '2027-01-04',
      endsOn: '2027-05-14',
      status: 'published',
    });
    expect(await fetchTerms(USER, 'another-programme')).toEqual([]);
  });
});

describe('4.6 asking as the student', () => {
  it('4.6 a semester not chosen, or no longer published, is no term', async () => {
    server.client.mockImplementation(() => fakeSupabase(pack({ ...profile, term: null })));
    expect((await fetchStudent(USER)).term).toBeNull();
  });

  it("4.4.9 asks nothing with another student's session, or none", async () => {
    for (const other of ['0194f3a2-7c1e-7d3b-9a4f-0000000000bb', null]) {
      session.userId = other;
      // They may sign in again: not an error to report.
      await expect(fetchStudent(USER)).rejects.toThrow(TryLaterError);
    }
    expect(server.client).not.toHaveBeenCalled();
  });

  it('4.4.9 takes in no answer once another student has signed in', async () => {
    server.client.mockImplementation(() => {
      session.userId = '0194f3a2-7c1e-7d3b-9a4f-0000000000bb';
      return fakeSupabase(pack(profile));
    });
    await expect(fetchStudent(USER)).rejects.toThrow(TryLaterError);
  });

  it('SYS-900 a query that fails fails the whole answer', async () => {
    server.client.mockImplementation(() => fakeSupabase(pack(profile), 'courses'));
    await expect(fetchCollege(USER, NITT, MCA)).rejects.toThrow('query failed');
  });
});
