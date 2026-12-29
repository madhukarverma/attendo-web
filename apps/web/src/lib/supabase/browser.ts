import type { Database } from '@attendo/db';
import { createBrowserClient } from '@supabase/ssr';
import { browserEnv } from '../browser-env';
import { authCookieOptions, parseCookies, serializeCookie, withSessionLifetime } from './cookies';

/**
 * How long Supabase may take, for each try. On weak Wi-Fi a device counts as connected while nothing
 * gets through, and a browser lets such a request hang for minutes. A slow connection needs a good
 * part of it.
 */
const ANSWER_MS = 30_000;

const fetchInTime: typeof fetch = (input, init) =>
  fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(ANSWER_MS) });

/** The Supabase client for Client Components, with the anon key (RLS applies). */
export function createSupabaseBrowserClient() {
  return createBrowserClient<Database>(browserEnv.supabaseUrl, browserEnv.supabaseAnonKey, {
    cookieOptions: authCookieOptions(window.location.protocol === 'https:'),
    global: { fetch: fetchInTime },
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
  });
}
