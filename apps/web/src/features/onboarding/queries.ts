import 'server-only';
import {
  availableSemesters,
  onboardingStep,
  selectableInstitutions,
  soleOptionId,
  termForSemester,
  type Clock,
  type CourseRecord,
  type CourseType,
  type ElectiveSlotRecord,
  type OnboardingStep,
  type PackStatus,
} from '@attendo/core';
import type { Database } from '@attendo/db';
import type { SupabaseClient } from '@supabase/supabase-js';

// What /onboarding shows (spec 8.2), read through supabase-js as the student, so RLS decides
// what they see (4.6): their own profile and subjects, active colleges, and the pack of the
// college they picked. The step comes from what is saved (D4, ONB-F-005), so a reload or
// another device returns to the same step.

export interface Choice {
  id: string;
  name: string;
}

/** A semester the student can pick, with the term that goes with it today (ONB-F-002). */
export interface SemesterChoice {
  semester: number;
  termId: string;
  termName: string;
}

export interface SubjectsData {
  termId: string;
  semester: number;
  /** The college's minimum attendance, every subject's starting target. */
  minAttendancePercent: number;
  courses: CourseRecord[];
  electiveSlots: ElectiveSlotRecord[];
}

export interface OnboardingData {
  userId: string;
  step: OnboardingStep;
  institutions: Choice[];
  /** The saved college, else the only one there is (NIT Trichy). */
  institutionId: string | null;
  programmes: Choice[];
  /** The saved programme, else the only one there is (MCA). */
  programmeId: string | null;
  /** By programme id. */
  semesters: Record<string, SemesterChoice[]>;
  /** The saved term's semester. */
  semester: number | null;
  /** Step 3's lists, only on step 3. */
  subjects: SubjectsData | null;
}

type Supabase = SupabaseClient<Database>;

/** The date in a time zone, as YYYY-MM-DD. */
export function dateIn(timeZone: string, clock: Clock): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(clock.now());
}

/** Throws the query's error, so the caller reports it once. */
function rows<T>(result: { data: T | null; error: Error | null }): T {
  if (result.error) throw result.error;
  if (result.data === null) throw new Error('No data');
  return result.data;
}

/** A published term of the college's programmes, as the semester pickers need it. */
interface PublishedTerm {
  id: string;
  programmeId: string;
  name: string;
  semester: number;
}

export interface SemesterLists {
  /** The college's programmes, by name. */
  programmes: Choice[];
  /** By programme id: the semesters with a published term, and the term for each today. */
  semesters: Record<string, SemesterChoice[]>;
  /** Every published term of those programmes. */
  terms: PublishedTerm[];
}

/**
 * ONB-F-002's lists for a college: its programmes, and for each the semesters with a published
 * term and the term each joins today (in the college's time zone). Throws when a query fails.
 */
export async function loadSemesters(
  supabase: Supabase,
  institution: { id: string; timezone: string },
  clock: Clock,
): Promise<SemesterLists> {
  const programmes = rows(
    await supabase
      .from('programmes')
      .select('id, name')
      .eq('institution_id', institution.id)
      .order('name'),
  );
  const terms = programmes.length
    ? rows(
        await supabase
          .from('terms')
          .select('id, programme_id, name, semester_number, session, starts_on, ends_on, status')
          .in(
            'programme_id',
            programmes.map((programme) => programme.id),
          )
          .eq('status', 'published'),
      ).map((row) => ({
        id: row.id,
        programmeId: row.programme_id,
        name: row.name,
        semesterNumber: row.semester_number,
        session: row.session,
        startsOn: row.starts_on,
        endsOn: row.ends_on,
        status: row.status as PackStatus,
      }))
    : [];
  const today = dateIn(institution.timezone, clock);
  const semesters: Record<string, SemesterChoice[]> = {};
  for (const programme of programmes) {
    const own = terms.filter((term) => term.programmeId === programme.id);
    semesters[programme.id] = availableSemesters(own).flatMap((number) => {
      const term = termForSemester(own, number, today);
      return term ? [{ semester: number, termId: term.id, termName: term.name }] : [];
    });
  }
  return {
    programmes,
    semesters,
    terms: terms.map(({ id, programmeId, name, semesterNumber }) => ({
      id,
      programmeId,
      name,
      semester: semesterNumber,
    })),
  };
}

/**
 * How many subjects the student has in a term on the server, soft-deleted ones left out, and
 * archived ones counted only `withArchived`. Throws when the query fails.
 */
export async function countSubjects(
  supabase: Supabase,
  userId: string,
  termId: string,
  { withArchived }: { withArchived: boolean },
): Promise<number> {
  let query = supabase
    .from('subjects')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('term_id', termId)
    .is('deleted_at', null);
  if (!withArchived) query = query.is('archived_at', null);
  const { count, error } = await query;
  if (error) throw error;
  return count ?? 0;
}

/** ONB-F-003's lists for a term: the programme's courses and elective slots. Throws on failure. */
export async function loadSubjectsData(
  supabase: Supabase,
  term: { programmeId: string; termId: string; semester: number; minAttendancePercent: number },
): Promise<SubjectsData> {
  const [courseRows, slotRows] = await Promise.all([
    supabase
      .from('courses')
      .select(
        'id, code, name, short_name, type, semester_number, lecture_hours, credits, elective_group',
      )
      .eq('programme_id', term.programmeId)
      .then(rows),
    supabase
      .from('elective_slots')
      .select('id, semester_number, name, elective_group, credits')
      .eq('programme_id', term.programmeId)
      .then(rows),
  ]);
  return {
    termId: term.termId,
    semester: term.semester,
    minAttendancePercent: term.minAttendancePercent,
    courses: courseRows.map((row) => ({
      id: row.id,
      code: row.code,
      name: row.name,
      shortName: row.short_name,
      type: row.type as CourseType,
      semesterNumber: row.semester_number,
      lectureHours: row.lecture_hours,
      credits: row.credits,
      electiveGroup: row.elective_group,
    })),
    electiveSlots: slotRows.map((row) => ({
      id: row.id,
      semesterNumber: row.semester_number,
      name: row.name,
      electiveGroup: row.elective_group,
      credits: row.credits,
    })),
  };
}

/** Reads everything the current step needs. Throws when a query fails. */
export async function loadOnboarding(
  supabase: Supabase,
  userId: string,
  clock: Clock,
): Promise<OnboardingData> {
  const [profile, institutionRows] = await Promise.all([
    supabase
      .from('profiles')
      .select('institution_id, programme_id, current_term_id')
      .eq('id', userId)
      .single()
      .then(rows),
    supabase
      .from('institutions')
      .select('id, name, status, timezone, min_attendance_percent')
      .then(rows),
  ]);
  const institutions = selectableInstitutions(
    institutionRows.map(
      (row) => ({ ...row, status: row.status === 'active' ? 'active' : 'hidden' }) as const,
    ),
  );
  const savedInstitution = institutionRows.find((row) => row.id === profile.institution_id);

  let programmes: Choice[] = [];
  let semesters: Record<string, SemesterChoice[]> = {};
  let semester: number | null = null;
  let subjectCount = 0;
  if (savedInstitution) {
    const lists = await loadSemesters(supabase, savedInstitution, clock);
    programmes = lists.programmes;
    semesters = lists.semesters;
    semester = lists.terms.find((term) => term.id === profile.current_term_id)?.semester ?? null;
    if (profile.current_term_id !== null) {
      subjectCount = await countSubjects(supabase, userId, profile.current_term_id, {
        withArchived: false,
      });
    }
  }

  const step = onboardingStep({
    institutionId: savedInstitution ? savedInstitution.id : null,
    programmeId: profile.programme_id,
    termId: semester === null ? null : profile.current_term_id,
    subjectCount,
  });

  let subjects: SubjectsData | null = null;
  if (
    step === 3 &&
    savedInstitution &&
    profile.programme_id &&
    profile.current_term_id &&
    semester
  ) {
    subjects = await loadSubjectsData(supabase, {
      programmeId: profile.programme_id,
      termId: profile.current_term_id,
      semester,
      minAttendancePercent: savedInstitution.min_attendance_percent,
    });
  }

  return {
    userId,
    step,
    institutions: institutions.map(({ id, name }) => ({ id, name })),
    institutionId: savedInstitution?.id ?? soleOptionId(institutions),
    programmes,
    programmeId: profile.programme_id ?? soleOptionId(programmes),
    semesters,
    semester,
    subjects,
  };
}
