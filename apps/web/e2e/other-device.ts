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

export interface OtherDevice {
  /** The IDs of the student's subjects, by name. */
  subjects: ReadonlyMap<string, string>;
  /** Adds these weekly classes. The returned function takes them away again. */
  addClasses: (classes: readonly Weekly[]) => Promise<() => Promise<void>>;
}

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
    const now = systemClock.now().toISOString();
    const ops = rows.map((row) => ({
      opId: newId(),
      table: 'timetable_slots',
      op,
      row: {
        ...row,
        user_id: userId,
        room: null,
        deleted_at: op === 'delete' ? now : null,
        client_updated_at: now,
      },
    }));
    const answer = await supabase.rpc('sync_push', { ops });
    const statuses = (answer.data ?? []) as { status: string }[];
    if (answer.error !== null || statuses.some(({ status }) => status !== 'applied')) {
      throw new Error(`The server refused a class: ${JSON.stringify(answer)}`);
    }
  }

  return {
    subjects: new Map(data.map(({ id, name }) => [name, id])),
    async addClasses(classes) {
      const rows = classes.map((one) => ({ ...one, id: newId() }));
      await push('upsert', rows);
      return () => push('delete', rows);
    },
  };
}
