import 'server-only';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@attendo/db';
import { publicEnv } from '../lib/public-env';

// The database half of /api/health (OPS-N-003): calls public.health(), the one function the anon
// role may call (4.6), with the anon key and no session.

const DB_TIMEOUT_MS = 3000;

const supabase = createClient<Database>(
  publicEnv.NEXT_PUBLIC_SUPABASE_URL,
  publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
);

export async function pingDatabase(): Promise<boolean> {
  const { data, error } = await supabase
    .rpc('health')
    .abortSignal(AbortSignal.timeout(DB_TIMEOUT_MS));
  return !error && data === 'ok';
}
