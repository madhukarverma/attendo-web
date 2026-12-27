// No server-only marker, for callback.ts's reason: it holds no secret, and index.ts exports the
// callback next to the schemas the browser forms import.
import type { User } from '@supabase/supabase-js';

// AUTH-F-003, ADR-0037: whose password an account has when its email is confirmed. Supabase keeps
// the password of an address's first sign-up. A later one, before the email is confirmed, sends
// a fresh link and drops its own password without a word: the student couldn't sign in with what
// they typed last, and whoever signed the address up first still could. So each sign-up gets a
// random mark, which goes with it to Supabase (user_metadata.sign_up), and the browser remembers
// the mark of the sign-up whose password was typed last there, and when it last asked for the
// mail. The confirm link comes back with both.

/** The cookie. It says nothing about the student (docs/legal/privacy.md names it). */
export const SIGN_UP_MARK = 'attendo-sign-up';

/** A day: the links work for an hour, and a student who comes back later can choose again. */
const MARK_MAX_AGE = 24 * 60 * 60;

/** Lax, since the link is opened from a mail app or another site. */
export function signUpMarkCookie(mark: string, askedAt: Date, secure: boolean) {
  return {
    name: SIGN_UP_MARK,
    value: `${mark}.${String(askedAt.getTime())}`,
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure,
    maxAge: MARK_MAX_AGE,
  } as const;
}

/** The mark in the cookie, for another mail to the same sign-up. */
export function markIn(cookie: string | undefined): string | undefined {
  return cookie?.split('.')[0];
}

/** Supabase sends an address its next mail a minute later at the soonest, so two times this close
 * mean one mail. */
const ONE_MAIL_MS = 30_000;

/**
 * False when the confirmed account may have an older password than the one typed last for its
 * address. A browser that remembers a sign-up knows its mark and the last mail that it asked for:
 * a later one, asked for elsewhere, may have been a later sign-up's. Any other browser only knows
 * that the account's first mail was its first sign-up's.
 */
export function hasLastPassword(
  user: Pick<User, 'created_at' | 'confirmation_sent_at' | 'user_metadata'>,
  cookie: string | undefined,
): boolean {
  if (cookie !== undefined && markIn(cookie) !== user.user_metadata.sign_up) return false;
  const known = cookie === undefined ? Date.parse(user.created_at) : Number(cookie.split('.')[1]);
  return Math.abs(Date.parse(user.confirmation_sent_at ?? '') - known) < ONE_MAIL_MS;
}
