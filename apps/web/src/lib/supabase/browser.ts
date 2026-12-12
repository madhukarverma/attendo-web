import type { Database } from '@attendo/db';
import { createBrowserClient } from '@supabase/ssr';
import { publicEnv } from '../public-env';
import { authCookieOptions, parseCookies, serializeCookie, withSessionLifetime } from './cookies';

/** The Supabase client for Client Components, with the anon key (RLS applies). */
export function createSupabaseBrowserClient() {
  return createBrowserClient<Database>(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL,
    publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookieOptions: authCookieOptions(window.location.protocol === 'https:'),
      // Its own cookie methods only to keep the 30-day lifetime (cookies.ts); otherwise the same
      // document.cookie reads and writes @supabase/ssr makes by default.
      cookies: {
        getAll: () => parseCookies(document.cookie),
        setAll(cookiesToSet) {
          for (const { name, value, options } of cookiesToSet) {
            document.cookie = serializeCookie(name, value, withSessionLifetime(options));
          }
        },
      },
    },
  );
}
