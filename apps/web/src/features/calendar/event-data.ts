import { collegeEvents, type PackStatus } from '@attendo/core';
import { asStudent } from '../../lib/supabase/as-student';
import { rows } from '../../lib/supabase/rows';
import type { CollegePlace, StudentEvent } from './college-events';

// What the college's calendar asks the server for, as the signed-in student, so RLS decides (4.6).
// Loaded with the first request.

/** The college's events for a student of this term (5.5). */
export function fetchCollegeEvents(
  userId: string,
  { institutionId, programmeId, term }: CollegePlace,
): Promise<StudentEvent[]> {
  return asStudent(userId, async (supabase) => {
    const [{ session }, events] = await Promise.all([
      supabase.from('terms').select('session').eq('id', term.id).single().then(rows),
      supabase
        .from('calendar_events')
        .select(
          'id, programme_id, session, semesters, starts_on, ends_on, kind, title, note, status',
        )
        .eq('institution_id', institutionId)
        .then(rows),
    ]);
    const records = events.map((row) => ({
      id: row.id,
      title: row.title,
      note: row.note,
      kind: row.kind,
      startsOn: row.starts_on,
      endsOn: row.ends_on,
      institutionId,
      programmeId: row.programme_id,
      session: row.session,
      semesters: row.semesters,
      status: row.status as PackStatus,
    }));
    const audience = { institutionId, programmeId, session, semester: term.semester };
    return collegeEvents(records, audience);
  });
}
