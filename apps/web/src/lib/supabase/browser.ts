import type { Database } from '@attendo/db';
import { createBrowserClient } from '@supabase/ssr';
import { publicEnv } from '../public-env';
import { authCookieOptions } from './cookies';

/** The Supabase client for Client Components, with the anon key (RLS applies). */
export function createSupabaseBrowserClient() {
  return createBrowserClient<Database>(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL,
    publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { cookieOptions: authCookieOptions(window.location.protocol === 'https:') },
  );
}
