// AUTH-F-005 and decision D2: the options of the Supabase session cookies, used by every client.
// - maxAge is 30 days. The proxy writes the cookies again each time it refreshes the session, so
//   only a browser left idle for 30 days loses them and must sign in again (a sliding window).
// - SameSite=Lax, and Secure everywhere except a local server on plain http.
// - Not HttpOnly (Stage 1 clarification n): the browser client reads the session for sync (4.4)
//   and Google sign-in. The nonce content security policy (SEC-S-028) is the defence against a
//   script that could read them.

/** 30 days, in seconds. */
export const AUTH_COOKIE_MAX_AGE = 30 * 24 * 60 * 60;

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** True for a local development host, where the app runs on plain http. */
export function isLocalHost(host: string | null | undefined): boolean {
  if (!host) return false;
  if (!URL.canParse(`http://${host}`)) return false;
  return LOCAL_HOSTS.has(new URL(`http://${host}`).hostname);
}

export function authCookieOptions(secure: boolean) {
  return {
    path: '/',
    sameSite: 'lax',
    secure,
    httpOnly: false,
    maxAge: AUTH_COOKIE_MAX_AGE,
  } as const;
}
