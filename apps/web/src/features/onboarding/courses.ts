import type { CourseRecord, CourseType } from '@attendo/core';
import type { Database } from '@attendo/db';
import type { SupabaseClient } from '@supabase/supabase-js';
import { rows } from '../../lib/supabase/rows';

/**
 * A programme's courses and electives (spec 6.2), as the student may read them: on the server for
 * onboarding and Settings (ONB-F-003), and in the browser for the app's shared data (4.6). Throws
 * when the query fails.
 */
export async function loadCourses(
  supabase: SupabaseClient<Database>,
  programmeId: string,
): Promise<CourseRecord[]> {
  const courses = await supabase
    .from('courses')
    .select(
      'id, code, name, short_name, type, semester_number, lecture_hours, credits, elective_group',
    )
    .eq('programme_id', programmeId)
    .then(rows);
  return courses.map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    shortName: row.short_name,
    type: row.type as CourseType,
    semesterNumber: row.semester_number,
    lectureHours: row.lecture_hours,
    credits: row.credits,
    electiveGroup: row.elective_group,
  }));
}
