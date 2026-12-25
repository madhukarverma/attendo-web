import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeSupabase, MCA, NITT, pack, SEM1_TERM, USER } from '../../test/pack-fixtures';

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

const { fetchCollege, fetchStudent } = await import('./student-data');
const { TryLaterError } = await import('../../lib/supabase/rows');

const profile = {
  display_name: 'Asha Rao',
  institution_id: NITT,
  programme_id: MCA,
  term: { id: SEM1_TERM, semester_number: 1, starts_on: '2026-08-13', ends_on: '2026-12-17' },
};

beforeEach(() => {
  session.userId = USER;
  server.client.mockReset();
  server.client.mockImplementation(() => fakeSupabase(pack(profile)));
});

// These two shapes are kept on students' devices: a change to either takes one more on SHAPE in
// lib/sync/shared-data.ts, so that no page reads the old one.
describe('4.6 the shapes kept on the device', () => {
  it('4.6 the student: their name, college, programme and current term', async () => {
    expect(await fetchStudent(USER)).toEqual({
      displayName: 'Asha Rao',
      institutionId: NITT,
      programmeId: MCA,
      term: { id: SEM1_TERM, semester: 1, startsOn: '2026-08-13', endsOn: '2026-12-17' },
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
