import { fixedClock } from '@attendo/core';
import { describe, expect, it, vi } from 'vitest';
import {
  fakeSupabase,
  MCA,
  NITT,
  pack,
  SEM1_TERM,
  SEM2_TERM,
  USER,
} from '../../test/pack-fixtures';

// Settings › Academics (ONB-F-006) reads the saved choices and the lists to change them, through
// RLS. The clock is at TEST_NOW (15 Sep 2026, 14.3).

// The onboarding module's entry also brings its pages, which read the public variables.
vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'ci-placeholder-anon-key-not-a-secret');
const { loadAcademics } = await import('./queries');

const clock = fixedClock();
const chosen = { institution_id: NITT, programme_id: MCA, current_term_id: SEM1_TERM };
const subject = { user_id: USER, term_id: SEM1_TERM, deleted_at: null, archived_at: null };

describe('ONB-F-006 what Settings › Academics shows', () => {
  it('the saved college, programme and term, with the lists to change them', async () => {
    const data = await loadAcademics(fakeSupabase(pack(chosen, [subject])), USER, clock);
    expect(data.userId).toBe(USER);
    expect(data.institutions).toEqual([{ id: NITT, name: 'NIT Tiruchirappalli' }]);
    expect(data.institution).toEqual({ id: NITT, name: 'NIT Tiruchirappalli' });
    expect(data.programmes).toMatchObject([{ id: MCA, name: 'Master of Computer Applications' }]);
    expect(data.programmeId).toBe(MCA);
    expect(data.semesters[MCA]?.map((choice) => choice.termId)).toEqual([SEM1_TERM, SEM2_TERM]);
    expect(data.term).toEqual({ id: SEM1_TERM, name: 'July 2026 session', semester: 1 });
    expect(data.serverSubjectCount).toBe(1);
    expect(data.subjects?.termId).toBe(SEM1_TERM);
    expect(data.subjects?.minAttendancePercent).toBe(75);
    expect(data.subjects?.courses.map((course) => course.code)).toContain('CA701');
  });

  it('archived subjects count, deleted ones and other terms do not', async () => {
    const rows = [
      { ...subject, archived_at: '2026-09-15T03:30:00Z' },
      { ...subject, deleted_at: '2026-09-15T03:30:00Z' },
      { ...subject, term_id: SEM2_TERM },
    ];
    const data = await loadAcademics(fakeSupabase(pack(chosen, rows)), USER, clock);
    expect(data.serverSubjectCount).toBe(1);
  });

  it('with nothing saved, only the colleges to pick from', async () => {
    const empty = { institution_id: null, programme_id: null, current_term_id: null };
    const data = await loadAcademics(fakeSupabase(pack(empty)), USER, clock);
    expect(data.institution).toBeNull();
    expect(data.programmes).toEqual([]);
    expect(data.term).toBeNull();
    expect(data.subjects).toBeNull();
    expect(data.serverSubjectCount).toBe(0);
  });

  it('a college without a programme or term saved offers its programmes and semesters', async () => {
    const data = await loadAcademics(
      fakeSupabase(pack({ ...chosen, programme_id: null, current_term_id: null })),
      USER,
      clock,
    );
    expect(data.institution?.id).toBe(NITT);
    expect(data.programmeId).toBeNull();
    expect(data.semesters[MCA]).toHaveLength(2);
    expect(data.term).toBeNull();
  });

  it('a term no longer published, or of another programme, counts as none', async () => {
    const withdrawn = pack(chosen);
    withdrawn.terms = (withdrawn.terms ?? []).map((term) =>
      term.id === SEM1_TERM ? { ...term, status: 'draft' } : term,
    );
    const data = await loadAcademics(fakeSupabase(withdrawn), USER, clock);
    expect(data.programmeId).toBe(MCA);
    expect(data.term).toBeNull();
    expect(data.subjects).toBeNull();

    const elsewhere = pack({ ...chosen, programme_id: '0194f3a2-7c1e-7d3b-9a4f-0000000000ff' });
    const other = await loadAcademics(fakeSupabase(elsewhere), USER, clock);
    expect(other.programmeId).toBeNull();
    expect(other.term).toBeNull();
  });

  it('a failed query throws, so the page reports it once', async () => {
    await expect(loadAcademics(fakeSupabase(pack(chosen), 'terms'), USER, clock)).rejects.toThrow(
      'query failed',
    );
    await expect(
      loadAcademics(fakeSupabase(pack(chosen), 'subjects'), USER, clock),
    ).rejects.toThrow('query failed');
  });
});
