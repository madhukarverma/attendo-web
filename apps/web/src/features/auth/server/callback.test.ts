import { describe, expect, it, vi } from 'vitest';
import { callbackTarget } from './callback';

/** An account that signed up at 9:00:00, whose first mail left two seconds later. */
const firstMail = {
  created_at: '2026-09-15T03:30:00.000Z',
  confirmation_sent_at: '2026-09-15T03:30:02.000Z',
  user_metadata: { sign_up: 'mark-1' },
};
/** The same account once a second mail has gone out, at the soonest a minute after the first. */
const laterMail = { ...firstMail, confirmation_sent_at: '2026-09-15T03:31:02.000Z' };

function fakeAuth(
  error: { code: string; message: string } | null = null,
  user: typeof firstMail = firstMail,
) {
  return {
    exchangeCodeForSession: vi.fn(() => Promise.resolve({ data: {}, error })),
    verifyOtp: vi.fn(() => Promise.resolve({ data: { user }, error })),
  };
}

/** Where the callback sends the visitor; `mark` is the one this browser's sign-up left. */
async function target(query: string, auth = fakeAuth(), mark?: string) {
  const cookies = {
    get: (name: string) =>
      name === 'attendo-sign-up' && mark !== undefined ? { name, value: mark } : undefined,
  };
  // The fake has only the two calls the callback makes.
  return callbackTarget(new URLSearchParams(query), auth as never, cookies);
}

describe('AUTH-F-009 /auth/callback', () => {
  it('AUTH-F-009 Google: exchanges the code, then goes to /app or the safe next path', async () => {
    const auth = fakeAuth();
    expect(await target('flow=google&code=abc', auth)).toBe('/app');
    expect(auth.exchangeCodeForSession).toHaveBeenCalledWith('abc');
    expect(await target('flow=google&code=abc&next=/app/stats')).toBe('/app/stats');
    expect(await target('flow=google&code=abc&next=//evil.example')).toBe('/app');
  });

  it('AUTH-106 a cancelled Google sign-in, AUTH-107 any other Google failure', async () => {
    expect(await target('flow=google&error=access_denied')).toBe('/sign-in?error=AUTH-106');
    expect(await target('flow=google&error=server_error')).toBe('/sign-in?error=AUTH-107');
    const failing = fakeAuth({ code: 'bad_code_verifier', message: 'fake' });
    expect(await target('flow=google&code=abc', failing)).toBe('/sign-in?error=AUTH-107');
  });

  it('AUTH-F-003 a verification link signs in and goes on to onboarding', async () => {
    const auth = fakeAuth();
    expect(await target('code=abc&next=/onboarding', auth)).toBe('/onboarding');
    // The email's own link has no `next`: the proxy sends a new student on from /app.
    expect(await target('token_hash=h1&type=signup', auth)).toBe('/app');
    expect(auth.verifyOtp).toHaveBeenCalledWith({ token_hash: 'h1', type: 'signup' });
  });

  // Supabase keeps the first sign-up's password: a later one, dropped, may be the one the student
  // typed last, and the first may not be theirs at all.
  it('AUTH-F-003 a confirm link goes on when the account has the password typed last', async () => {
    const link = 'token_hash=h1&type=signup';
    expect(await target(link, fakeAuth(null, firstMail), 'mark-1')).toBe('/app');
    // "Resend email" sends another link for the same sign-up.
    expect(await target(link, fakeAuth(null, laterMail), 'mark-1')).toBe('/app');
    // Another browser, or a mail app's own: one mail means one sign-up.
    expect(await target(link, fakeAuth(null, firstMail))).toBe('/app');
  });

  it('AUTH-F-003 after a second sign-up, the confirm link has the student choose the password', async () => {
    const link = 'token_hash=h1&type=signup';
    const choose = '/reset-password?confirmed=1';
    expect(await target(link, fakeAuth(null, laterMail), 'mark-2')).toBe(choose);
    // Within a minute no second mail goes out, and the first one's link is opened.
    expect(await target(link, fakeAuth(null, firstMail), 'mark-2')).toBe(choose);
    expect(await target(link, fakeAuth(null, laterMail))).toBe(choose);
    // Signed up through Supabase itself, past the site: no mark, and no time to go by.
    const bare = { ...firstMail, confirmation_sent_at: '', user_metadata: { sign_up: '' } };
    expect(await target(link, fakeAuth(null, bare))).toBe(choose);
    expect(await target(link, fakeAuth(null, bare), 'mark-1')).toBe(choose);
  });

  it('AUTH-F-004 a recovery link goes to /reset-password', async () => {
    expect(await target('token_hash=h1&type=recovery')).toBe('/reset-password');
    expect(await target('token_hash=h1&type=recovery', fakeAuth(null, laterMail), 'mark-2')).toBe(
      '/reset-password',
    );
    expect(await target('code=abc&next=/reset-password')).toBe('/reset-password');
  });

  it('SEC-S-014 an expired or used link gets AUTH-103', async () => {
    const used = fakeAuth({ code: 'otp_expired', message: 'fake' });
    expect(await target('token_hash=h1&type=recovery', used)).toBe('/sign-in?error=AUTH-103');
    expect(await target('code=abc', used)).toBe('/sign-in?error=AUTH-103');
    expect(await target('error=access_denied&error_code=otp_expired')).toBe(
      '/sign-in?error=AUTH-103',
    );
  });

  it('nothing to exchange, or an unknown link type, goes to sign-in', async () => {
    const auth = fakeAuth();
    expect(await target('', auth)).toBe('/sign-in');
    expect(await target('token_hash=h1&type=invite', auth)).toBe('/sign-in');
    expect(auth.verifyOtp).not.toHaveBeenCalled();
  });
});
