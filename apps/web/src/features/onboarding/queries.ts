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
  const semesters: Record<string, SemesterChoice[]> = {};
  let semester: number | null = null;
  let subjectCount = 0;
  if (savedInstitution) {
    programmes = rows(
      await supabase
        .from('programmes')
        .select('id, name')
        .eq('institution_id', savedInstitution.id)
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
    const today = dateIn(savedInstitution.timezone, clock);
    for (const programme of programmes) {
      const own = terms.filter((term) => term.programmeId === programme.id);
      semesters[programme.id] = availableSemesters(own).flatMap((number) => {
        const term = termForSemester(own, number, today);
        return term ? [{ semester: number, termId: term.id, termName: term.name }] : [];
      });
    }
    semester = terms.find((term) => term.id === profile.current_term_id)?.semesterNumber ?? null;
    if (profile.current_term_id !== null) {
      const { count, error } = await supabase
        .from('subjects')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('term_id', profile.current_term_id)
        .is('deleted_at', null)
        .is('archived_at', null);
      if (error) throw error;
      subjectCount = count ?? 0;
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
    const [courseRows, slotRows] = await Promise.all([
      supabase
        .from('courses')
        .select(
          'id, code, name, short_name, type, semester_number, lecture_hours, credits, elective_group',
        )
        .eq('programme_id', profile.programme_id)
        .then(rows),
      supabase
        .from('elective_slots')
        .select('id, semester_number, name, elective_group, credits')
        .eq('programme_id', profile.programme_id)
        .then(rows),
    ]);
    subjects = {
      termId: profile.current_term_id,
      semester,
      minAttendancePercent: savedInstitution.min_attendance_percent,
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
