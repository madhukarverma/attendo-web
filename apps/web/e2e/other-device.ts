import { newId, systemClock } from '@attendo/core';
import type { Database } from '@attendo/db';
import { createClient } from '@supabase/supabase-js';
import { testUserPassword } from './journeys';

// A seeded student's other device, as far as it needs no screen: what it saves is on the server at
// once, and a page of theirs has it with its next pull (4.4.6). For what a journey's own screens
// don't make, such as a whole timetable.

type Tables = Database['public']['Tables'];
type Weekly = Pick<
  Tables['timetable_slots']['Row'],
  'subject_id' | 'weekday' | 'starts_at' | 'ends_at'
>;

/** A weekly class by its subject's name: on weekday 1, Monday, to 7, from "09:00" to "09:50". */
export type NamedClass = readonly [
  subject: string,
  weekday: number,
  startsAt: string,
  endsAt: string,
];

export interface OtherDevice {
  /** Adds these weekly classes. The returned function takes them away again. */
  addClasses: (classes: readonly NamedClass[]) => Promise<() => Promise<void>>;
}

/**
 * When this device adds what it adds: before the semester that the pages' clocks are in. Of two
 * changes the later one counts (4.4.5), so a page can change these classes.
 */
const BEFORE_THE_SEMESTER = '2026-08-01T00:00:00Z';

export async function otherDevice(email: string): Promise<OtherDevice> {
  const supabase = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const session = await supabase.auth.signInWithPassword({ email, password: testUserPassword() });
  if (session.error) throw session.error;
  const userId = session.data.user.id;
  const { data, error } = await supabase
    .from('subjects')
    .select('id, name')
    .is('archived_at', null);
  if (error) throw error;

  async function push(op: 'upsert' | 'delete', rows: readonly (Weekly & { id: string })[]) {
    const at = op === 'delete' ? systemClock.now().toISOString() : BEFORE_THE_SEMESTER;
    const ops = rows.map((row) => ({
      opId: newId(),
      table: 'timetable_slots',
      op,
      row: {
        ...row,
        user_id: userId,
        room: null,
        deleted_at: op === 'delete' ? at : null,
        client_updated_at: at,
      },
    }));
    const answer = await supabase.rpc('sync_push', { ops });
    const statuses = (answer.data ?? []) as { status: string }[];
    if (answer.error !== null || statuses.some(({ status }) => status !== 'applied')) {
      throw new Error(`The server refused a class: ${JSON.stringify(answer)}`);
    }
  }

  const subjects = new Map(data.map(({ id, name }) => [name, id]));
  return {
    async addClasses(classes) {
      const rows = classes.map(([subject, weekday, starts_at, ends_at]) => {
        const subject_id = subjects.get(subject);
        if (subject_id === undefined) throw new Error(`${email} has no ${subject}.`);
        return { id: newId(), subject_id, weekday, starts_at, ends_at };
      });
      await push('upsert', rows);
      return () => push('delete', rows);
    },
  };
}
