import { stringFromBase64URL } from '@supabase/ssr';
import { browserEnv } from '../browser-env';
import { parseCookies } from './cookies';

// Whose session this browser holds, read from the session cookie itself: no request, and the same
// answer with an expired token or without a connection, where auth.getSession() would first try to
// refresh it. A session can end without a sign-out, and another student can then sign in on the
// same browser, so sync asks this before each push and pull (4.4.9). It is a check between
// students of one browser, not a permission: the database checks the token itself (4.6).

const ENCODED = 'base64-';

/** The session as supabase-js stored it: one cookie, or `.0`, `.1` and so on when it is long. */
function sessionText(): string {
  const cookies = new Map(parseCookies(document.cookie).map(({ name, value }) => [name, value]));
  // supabase-js's own name for it (its default storageKey).
  const project = new URL(browserEnv.supabaseUrl).hostname.split('.')[0] ?? '';
  const key = `sb-${project}-auth-token`;
  let text = cookies.get(key) ?? '';
  if (text === '') {
    for (let part = 0; cookies.has(`${key}.${String(part)}`); part += 1) {
      text += cookies.get(`${key}.${String(part)}`) ?? '';
    }
  }
  return text.startsWith(ENCODED) ? stringFromBase64URL(text.slice(ENCODED.length)) : text;
}

/** The signed-in student's ID, or null without a session that reads. */
export function sessionUserId(): string | null {
  try {
    const session = JSON.parse(sessionText()) as { access_token: string };
    // The ID the database sees: the token's subject.
    const claims = JSON.parse(stringFromBase64URL(session.access_token.split('.')[1] ?? '')) as {
      sub?: unknown;
    };
    return typeof claims.sub === 'string' ? claims.sub : null;
  } catch {
    return null;
  }
}
