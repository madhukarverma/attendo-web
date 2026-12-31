import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import { rows, TryLaterError } from '../../lib/supabase/rows';
import { sessionUserId } from '../../lib/supabase/session-user';
import { loadCourses, loadTerms, type Term } from '../onboarding';
import type { College, Student } from './student-queries';

// What the student queries ask the server for, as the signed-in student, so RLS decides (4.6).
// Loaded with the first request.

/**
 * Only this page's student may ask, and take the answer in (4.4.9). Their session may be back
 * later, once they have signed in again; with another student's the page opens again as theirs.
 */
function assertSameStudent(userId: string): void {
  if (sessionUserId() !== userId) {
    throw new TryLaterError("The session isn't this page's student's.");
  }
}

async function asStudent<T>(
  userId: string,
  ask: (supabase: ReturnType<typeof createSupabaseBrowserClient>) => Promise<T>,
): Promise<T> {
  assertSameStudent(userId);
  const answer = await ask(createSupabaseBrowserClient());
  assertSameStudent(userId);
  return answer;
}

export function fetchStudent(userId: string): Promise<Student> {
  return asStudent(userId, async (supabase) => {
    const { term, ...profile } = await supabase
      .from('profiles')
      .select(
        'display_name, institution_id, programme_id, term:terms(id, semester_number, starts_on, ends_on)',
      )
      .eq('id', userId)
      .single()
      .then(rows);
    return {
      displayName: profile.display_name,
      institutionId: profile.institution_id,
      programmeId: profile.programme_id,
      term: term && {
        id: term.id,
        semester: term.semester_number,
        startsOn: term.starts_on,
        endsOn: term.ends_on,
      },
    };
  });
}

export function fetchCollege(
  userId: string,
  institutionId: string,
  programmeId: string,
): Promise<College> {
  return asStudent(userId, async (supabase) => {
    const [institution, courses] = await Promise.all([
      supabase
        .from('institutions')
        .select('timezone, weekend_days, min_attendance_percent')
        .eq('id', institutionId)
        .single()
        .then(rows),
      loadCourses(supabase, programmeId),
    ]);
    return {
      timezone: institution.timezone,
      weekendDays: institution.weekend_days,
      minAttendancePercent: institution.min_attendance_percent,
      courses,
    };
  });
}

export function fetchTerms(userId: string, programmeId: string): Promise<Term[]> {
  return asStudent(userId, (supabase) => loadTerms(supabase, [programmeId]));
}
