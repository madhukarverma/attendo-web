import { fixedClock } from '@attendo/core';
import { describe, expect, it } from 'vitest';
import { loadOnboarding } from './queries';
import {
  fakeSupabase,
  HIDDEN,
  MCA,
  NITT,
  pack,
  SEM1_TERM,
  SEM2_TERM,
  SLOT,
  USER,
} from '../../test/pack-fixtures';

// Spec 8.2 with D4: the step comes from what is saved, and each step gets its lists. The clock
// is at TEST_NOW (15 Sep 2026, 14.3).

const clock = fixedClock();
const empty = { institution_id: null, programme_id: null, current_term_id: null };
const chosen = { institution_id: NITT, programme_id: MCA, current_term_id: SEM1_TERM };

describe('8.2 what each onboarding step shows', () => {
  it('ONB-F-001 ACAD-F-001 a new student starts at step 1 with active colleges from the data, the only one picked', async () => {
    const data = await loadOnboarding(fakeSupabase(pack(empty)), USER, clock);
    expect(data.step).toBe(1);
    expect(data.institutions).toEqual([{ id: NITT, name: 'NIT Tiruchirappalli' }]);
    expect(data.institutions.some((institution) => institution.id === HIDDEN)).toBe(false);
    expect(data.institutionId).toBe(NITT);
    expect(data.subjects).toBeNull();
  });

  it('ONB-F-002 after the college, the programme starts picked and each semester has its term', async () => {
    const profile = { ...empty, institution_id: NITT };
    const data = await loadOnboarding(fakeSupabase(pack(profile)), USER, clock);
    expect(data.step).toBe(2);
    expect(data.programmeId).toBe(MCA);
    expect(data.semesters[MCA]).toEqual([
      { semester: 1, termId: SEM1_TERM, termName: 'July 2026 session' },
      { semester: 2, termId: SEM2_TERM, termName: 'January 2027 session' },
    ]);
    expect(data.semester).toBeNull();
  });

  it('ONB-F-002 at TEST_NOW, Semester I picks the July 2026 term', async () => {
    const data = await loadOnboarding(
      fakeSupabase(pack({ ...empty, institution_id: NITT })),
      USER,
      clock,
    );
    expect(data.semesters[MCA]?.find((choice) => choice.semester === 1)?.termName).toBe(
      'July 2026 session',
    );
  });

  it('ONB-F-002 a term ends at midnight in the college time zone, not at midnight UTC', async () => {
    const tables = pack({ ...empty, institution_id: NITT });
    const july2027 = {
      ...tables.terms?.[0],
      id: '0194f3a2-7c1e-7d3b-9a4f-000000000022',
      name: 'July 2027 session',
      session: '2027-07',
      starts_on: '2027-08-12',
      ends_on: '2027-12-16',
    };
    const supabase = () => fakeSupabase({ ...tables, terms: [...(tables.terms ?? []), july2027] });
    const semesterOneAt = async (now: string) => {
      const data = await loadOnboarding(supabase(), USER, fixedClock(now));
      return data.semesters[MCA]?.[0]?.termName;
    };
    // 18:30 UTC is midnight in Asia/Kolkata, when 17 Dec 2026, the term's last day, is over.
    expect(await semesterOneAt('2026-12-17T18:29:00Z')).toBe('July 2026 session');
    expect(await semesterOneAt('2026-12-17T18:30:00Z')).toBe('July 2027 session');
  });

  it('ONB-F-003 with a term and no subjects, step 3 gets the courses, slots and the target', async () => {
    const data = await loadOnboarding(fakeSupabase(pack(chosen)), USER, clock);
    expect(data.step).toBe(3);
    expect(data.semester).toBe(1);
    expect(data.subjects?.termId).toBe(SEM1_TERM);
    expect(data.subjects?.minAttendancePercent).toBe(75);
    expect(data.subjects?.courses.map((course) => course.code)).toContain('CA701');
    expect(data.subjects?.courses.find((course) => course.code === 'CA751')).toMatchObject({
      type: 'elective',
      electiveGroup: 'A',
      shortName: 'DM',
    });
    expect(data.subjects?.electiveSlots).toEqual([
      { id: SLOT, semesterNumber: 1, name: 'Elective-I', electiveGroup: 'A', credits: 3 },
    ]);
  });

  it('ONB-F-005 a subject in the term resumes at step 4; archived or deleted ones do not count', async () => {
    const live = { user_id: USER, term_id: SEM1_TERM, deleted_at: null, archived_at: null };
    const done = await loadOnboarding(fakeSupabase(pack(chosen, [live])), USER, clock);
    expect(done.step).toBe(4);
    expect(done.subjects).toBeNull();
    const gone = [
      { ...live, deleted_at: '2026-09-15T03:30:00Z' },
      { ...live, archived_at: '2026-09-15T03:30:00Z' },
    ];
    expect((await loadOnboarding(fakeSupabase(pack(chosen, gone)), USER, clock)).step).toBe(3);
  });

  it('ONB-F-005 a saved term that is no longer published goes back to step 2', async () => {
    const profile = { ...chosen, current_term_id: '0194f3a2-7c1e-7d3b-9a4f-0000000000ff' };
    const data = await loadOnboarding(fakeSupabase(pack(profile)), USER, clock);
    expect(data.step).toBe(2);
  });

  it('8.2 a failed query throws for the screen to report', async () => {
    await expect(
      loadOnboarding(fakeSupabase(pack(chosen), 'courses'), USER, clock),
    ).rejects.toThrow('query failed');
    await expect(
      loadOnboarding(fakeSupabase(pack(chosen), 'subjects'), USER, clock),
    ).rejects.toThrow('query failed');
  });
});
