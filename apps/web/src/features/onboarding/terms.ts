import type { PackStatus, TermRecord } from '@attendo/core';
import type { Database } from '@attendo/db';
import type { SupabaseClient } from '@supabase/supabase-js';
import { rows } from '../../lib/supabase/rows';

export interface Term extends TermRecord {
  /** Such as "January 2027 session". */
  name: string;
}

/**
 * The programmes' published terms (spec 6.2), as the student may read them: on the server for the
 * semester pickers (ONB-F-002), and in the browser for the app's shared data (4.6). Throws when the
 * query fails.
 */
export async function loadTerms(
  supabase: SupabaseClient<Database>,
  programmeIds: readonly string[],
): Promise<Term[]> {
  const terms = await supabase
    .from('terms')
    .select('id, programme_id, name, semester_number, session, starts_on, ends_on, status')
    .in('programme_id', programmeIds)
    .eq('status', 'published')
    .then(rows);
  return terms.map((row) => ({
    id: row.id,
    programmeId: row.programme_id,
    name: row.name,
    semesterNumber: row.semester_number,
    session: row.session,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    status: row.status as PackStatus,
  }));
}
