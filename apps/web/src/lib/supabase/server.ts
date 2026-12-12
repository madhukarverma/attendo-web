import 'server-only';
import type { Database } from '@attendo/db';
import { createServerClient } from '@supabase/ssr';
import { cookies, headers } from 'next/headers';
import { publicEnv } from '../public-env';
import { authCookieOptions, isLocalHost, withSessionLifetime } from './cookies';

/**
 * A Supabase client for Server Components, Server Actions and Route Handlers, acting as the
 * signed-in user (RLS applies). Create one per request.
 */
export async function createSupabaseServerClient() {
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  return createServerClient<Database>(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL,
    publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookieOptions: authCookieOptions(!isLocalHost(headerList.get('host'))),
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, withSessionLifetime(options));
            }
          } catch {
            // Server Components can't set cookies. The proxy refreshes the session instead.
          }
        },
      },
    },
  );
}
