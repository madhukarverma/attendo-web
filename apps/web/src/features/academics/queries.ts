import 'server-only';
import { selectableInstitutions, type Clock } from '@attendo/core';
import type { Database } from '@attendo/db';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  countSubjects,
  loadSemesters,
  loadSubjectsData,
  type Choice,
  type SemesterChoice,
  type SubjectsData,
} from '../onboarding';

// What Settings › Academics shows (spec 8.12, ONB-F-006), read through supabase-js as the
// student, so RLS decides what they see (4.6): their profile, the colleges they may pick, and
// their college's programmes and published terms. The subjects themselves are read from the
// device database on the page (4.4.4); the server only says how many the term has, so a device
// that hasn't pulled yet shows "loading" rather than "none".

/** The saved term, while it is still published for the saved programme. */
interface AcademicTerm {
  id: string;
  name: string;
  semester: number;
}

export interface AcademicsData {
  userId: string;
  /** The colleges the student may pick (ONB-F-001). */
  institutions: Choice[];
  /** The saved college, if it can still be read. */
  institution: Choice | null;
  /** The saved college's programmes. */
  programmes: Choice[];
  /** The saved programme, while it is still the college's. */
  programmeId: string | null;
  /** By programme id (ONB-F-002). */
  semesters: Record<string, SemesterChoice[]>;
  term: AcademicTerm | null;
  /** Subjects the server has in the term, archived ones counted; 0 without a term. */
  serverSubjectCount: number;
  /** The term's courses and elective slots, for choosing subjects (ONB-F-003); null without a term. */
  subjects: SubjectsData | null;
}

type Supabase = SupabaseClient<Database>;

/** Throws the query's error, so the caller reports it once. */
function rows<T>(result: { data: T | null; error: Error | null }): T {
  if (result.error) throw result.error;
  if (result.data === null) throw new Error('No data');
  return result.data;
}

/** Reads everything the section shows. Throws when a query fails. */
export async function loadAcademics(
  supabase: Supabase,
  userId: string,
  clock: Clock,
): Promise<AcademicsData> {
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
  ).map(({ id, name }) => ({ id, name }));
  const saved = institutionRows.find((row) => row.id === profile.institution_id);
  const data: AcademicsData = {
    userId,
    institutions,
    institution: saved ? { id: saved.id, name: saved.name } : null,
    programmes: [],
    programmeId: null,
    semesters: {},
    term: null,
    serverSubjectCount: 0,
    subjects: null,
  };
  if (!saved) return data;

  const lists = await loadSemesters(supabase, saved, clock);
  data.programmes = lists.programmes;
  data.semesters = lists.semesters;
  data.programmeId = lists.programmes.some((programme) => programme.id === profile.programme_id)
    ? profile.programme_id
    : null;
  const term = lists.terms.find(
    (candidate) =>
      candidate.id === profile.current_term_id && candidate.programmeId === data.programmeId,
  );
  if (!term || data.programmeId === null) return data;

  data.term = { id: term.id, name: term.name, semester: term.semester };
  const [count, subjects] = await Promise.all([
    countSubjects(supabase, userId, term.id, { withArchived: true }),
    loadSubjectsData(supabase, {
      programmeId: data.programmeId,
      termId: term.id,
      semester: term.semester,
      minAttendancePercent: saved.min_attendance_percent,
    }),
  ]);
  data.serverSubjectCount = count;
  data.subjects = subjects;
  return data;
}
