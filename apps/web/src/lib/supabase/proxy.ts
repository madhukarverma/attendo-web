import type { Database } from '@attendo/db';
import { createServerClient } from '@supabase/ssr';
import type { NextRequest, NextResponse } from 'next/server';
import { publicEnv } from '../public-env';
import { authCookieOptions, isLocalHost, withSessionLifetime } from './cookies';

type CookieToSet = {
  name: string;
  value: string;
  options: Parameters<NextResponse['cookies']['set']>[2];
};

/**
 * A Supabase client for the proxy. Refreshed auth cookies are written to the request (so pages
 * rendered in the same request see the new session) and kept, with the no-store headers
 * @supabase/ssr asks for, until `commit` copies them onto the response the proxy returns.
 */
export function createProxySupabase(request: NextRequest) {
  const cookiesToSet: CookieToSet[] = [];
  const headersToSet: Record<string, string> = {};

  const supabase = createServerClient<Database>(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL,
    publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      // Each refresh writes the cookies again with a fresh 30-day maxAge (D2).
      cookieOptions: authCookieOptions(!isLocalHost(request.nextUrl.host)),
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookies, headers) {
          for (const cookie of cookies) {
            request.cookies.set(cookie.name, cookie.value);
            cookiesToSet.push({ ...cookie, options: withSessionLifetime(cookie.options) });
          }
          Object.assign(headersToSet, headers);
        },
      },
    },
  );

  function commit<T extends NextResponse>(response: T): T {
    for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
    for (const [key, value] of Object.entries(headersToSet)) response.headers.set(key, value);
    return response;
  }

  return { supabase, commit };
}
