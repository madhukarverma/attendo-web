import type { CookieOptions } from '@supabase/ssr';

// AUTH-F-005 and decision D2: the options of the Supabase session cookies, used by every client.
// - maxAge is 30 days. The cookies are written again each time the session refreshes, so only a
//   browser left idle for 30 days loses them and must sign in again (a sliding window).
//   @supabase/ssr 0.12.7 replaces any maxAge with its own 400 days, so every client's setAll
//   passes the options through withSessionLifetime.
// - SameSite=Lax, and Secure everywhere except a local server on plain http.
// - Not HttpOnly, as @supabase/ssr leaves them: the browser client reads the session for sync
//   (4.4) and Google sign-in. Open question for the Owner (STATUS.md, Stage 1 clarification n).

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

/**
 * The options a cookie is written with: one being set gets the 30-day lifetime (D2), a removal
 * (maxAge 0) stays a removal.
 */
export function withSessionLifetime(options: CookieOptions): CookieOptions {
  return options.maxAge === 0 ? options : { ...options, maxAge: AUTH_COOKIE_MAX_AGE };
}

function decodeValue(raw: string): string {
  const value = raw.length > 1 && raw.startsWith('"') && raw.endsWith('"') ? raw.slice(1, -1) : raw;
  if (!value.includes('%')) return value;
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** `document.cookie` as name and value pairs; the first of two same-named cookies wins. */
export function parseCookies(header: string): { name: string; value: string }[] {
  const found = new Map<string, string>();
  for (const pair of header.split(';')) {
    const at = pair.indexOf('=');
    const name = at < 0 ? '' : pair.slice(0, at).trim();
    if (name && !found.has(name)) found.set(name, decodeValue(pair.slice(at + 1).trim()));
  }
  return [...found].map(([name, value]) => ({ name, value }));
}

const SAME_SITE = { lax: 'Lax', strict: 'Strict', none: 'None' } as const;

/** One cookie for `document.cookie`, as the `cookie` package writes it (HttpOnly can't be set here). */
export function serializeCookie(name: string, value: string, options: CookieOptions): string {
  const parts = [`${name}=${encodeURIComponent(value)}`];
  if (options.maxAge !== undefined) parts.push(`Max-Age=${String(Math.floor(options.maxAge))}`);
  if (options.expires) parts.push(`Expires=${options.expires.toUTCString()}`);
  if (options.domain) parts.push(`Domain=${options.domain}`);
  parts.push(`Path=${options.path ?? '/'}`);
  if (options.sameSite === true) parts.push('SameSite=Strict');
  else if (options.sameSite) parts.push(`SameSite=${SAME_SITE[options.sameSite]}`);
  if (options.secure) parts.push('Secure');
  if (options.partitioned) parts.push('Partitioned');
  return parts.join('; ');
}
