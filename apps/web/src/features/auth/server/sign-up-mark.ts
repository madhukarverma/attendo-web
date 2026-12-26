// No server-only marker, for callback.ts's reason: it holds no secret, and index.ts exports the
// callback next to the schemas the browser forms import.
import type { User } from '@supabase/supabase-js';

// AUTH-F-003, ADR-0037: whose password an account has when its email is confirmed. Supabase keeps
// the password of an address's first sign-up. A later one, before the email is confirmed, sends
// a fresh link and drops its own password without a word: the student couldn't sign in with what
// they typed last, and whoever signed the address up first still could. So each sign-up gets a
// random mark, which goes with it to Supabase (user_metadata.sign_up) and stays in a cookie of
// this browser. The confirm link comes back with both.

/** The cookie: a random code and nothing about the student (docs/legal/privacy.md names it). */
export const SIGN_UP_MARK = 'attendo-sign-up';

/** A day: the links work for an hour, and a student who comes back later can choose again. */
const MARK_MAX_AGE = 24 * 60 * 60;

/** Only the callback reads it. Lax, since the link is opened from a mail app or another site. */
export function signUpMarkOptions(secure: boolean) {
  return {
    path: '/auth/callback',
    httpOnly: true,
    sameSite: 'lax',
    secure,
    maxAge: MARK_MAX_AGE,
  } as const;
}

/** An account's first mail leaves with it. Supabase sends the next one a minute later at the soonest. */
const FIRST_MAIL_MS = 30_000;

/**
 * True when the confirmed account has the password that was typed last for its address. The
 * browser of the last sign-up knows by its mark. Any other browser can only tell while no second
 * mail went out: then there was one sign-up, and the link belongs to it.
 */
export function hasLastPassword(
  user: Pick<User, 'created_at' | 'confirmation_sent_at' | 'user_metadata'>,
  mark: string | undefined,
): boolean {
  if (mark !== undefined) return user.user_metadata.sign_up === mark;
  const sentAt = Date.parse(user.confirmation_sent_at ?? '');
  return sentAt - Date.parse(user.created_at) < FIRST_MAIL_MS;
}
