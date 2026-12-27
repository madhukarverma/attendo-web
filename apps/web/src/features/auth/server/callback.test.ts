import { describe, expect, it, vi } from 'vitest';
import { callbackTarget } from './callback';
import { signUpMarkCookie } from './sign-up-mark';

/** An account that signed up at 9:00:00, whose first mail left two seconds later. */
const firstMail = {
  created_at: '2026-09-15T03:30:00.000Z',
  confirmation_sent_at: '2026-09-15T03:30:02.000Z',
  user_metadata: { sign_up: 'mark-1' },
};
/** The same account once a second mail has gone out, at the soonest a minute after the first. */
const laterMail = { ...firstMail, confirmation_sent_at: '2026-09-15T03:31:02.000Z' };
const muchLater = { ...firstMail, confirmation_sent_at: '2026-09-15T03:40:02.000Z' };

const CONFIRM = 'token_hash=h1&type=signup';

type Refusal = { code: string; message: string } | null;

function fakeAuth(error: Refusal = null, user: typeof firstMail = firstMail) {
  return {
    exchangeCodeForSession: vi.fn(() => Promise.resolve({ data: {}, error })),
    verifyOtp: vi.fn(() => Promise.resolve({ data: { user }, error })),
    updateUser: vi.fn((_change: { password: string }) =>
      Promise.resolve({ data: {}, error: null as Refusal }),
    ),
  };
}

/** This browser's cookies; `kept` is the one its sign-up left. */
function fakeCookies(kept?: { name: string; value: string }) {
  return {
    get: (name: string) => (name === kept?.name ? kept : undefined),
    delete: vi.fn(),
  };
}

/** The cookie of a browser that typed a password for the sign-up `mark`, and asked for its last
 * mail two seconds after that one was written. */
function cookie(mark: string, mail: typeof firstMail) {
  return signUpMarkCookie(mark, new Date(Date.parse(mail.confirmation_sent_at) + 2_000), true);
}

/** Where the callback sends the visitor. The fakes have only the calls it makes. */
async function target(query: string, auth = fakeAuth(), cookies = fakeCookies(), report = vi.fn()) {
  return callbackTarget(new URLSearchParams(query), auth as never, cookies, report);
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
    for (const [user, kept] of [
      [firstMail, cookie('mark-1', firstMail)],
      // "Resend email" sends another link for the same sign-up, and this browser asked for it.
      [laterMail, cookie('mark-1', laterMail)],
      // Another browser, or a mail app's own: one mail means one sign-up.
      [firstMail, undefined],
    ] as const) {
      const auth = fakeAuth(null, user);
      expect(await target(CONFIRM, auth, fakeCookies(kept))).toBe('/app');
      expect(auth.updateUser).not.toHaveBeenCalled();
    }
  });

  it('AUTH-F-003 after a second sign-up, the old password goes at once and the student chooses', async () => {
    // Signed up through Supabase itself, past the site: no mark, and no time to go by.
    const bare = { ...firstMail, confirmation_sent_at: '', user_metadata: { sign_up: '' } };
    const passwords = new Set<string>();
    for (const [user, kept] of [
      // Another password typed here, with a second mail or refused within the minute.
      [laterMail, cookie('mark-2', laterMail)],
      [firstMail, cookie('mark-2', firstMail)],
      // Typed elsewhere: the second mail is opened in the first sign-up's browser, or in another.
      [laterMail, cookie('mark-1', firstMail)],
      [laterMail, undefined],
      // This browser asked for a mail since, but to another address.
      [laterMail, cookie('mark-1', muchLater)],
      [bare, undefined],
      [bare, cookie('', firstMail)],
    ] as const) {
      const auth = fakeAuth(null, user);
      expect(await target(CONFIRM, auth, fakeCookies(kept))).toBe('/reset-password?confirmed=1');
      for (const [change] of auth.updateUser.mock.calls) passwords.add(change.password);
    }
    // One that no one knows, each time.
    expect(passwords.size).toBe(7);
    expect([...passwords].every((password) => password.length === 36)).toBe(true);
  });

  it('AUTH-F-003 an old password that could not be replaced is reported, and the student still chooses', async () => {
    const auth = fakeAuth(null, laterMail);
    const refusal = { code: 'unexpected_failure', message: 'fake' };
    auth.updateUser.mockResolvedValue({ data: {}, error: refusal });
    const report = vi.fn();
    expect(await target(CONFIRM, auth, fakeCookies(), report)).toBe('/reset-password?confirmed=1');
    expect(report.mock.calls).toEqual([[refusal, 'SYS-500']]);
  });

  it('AUTH-F-003 PRV-P-010 the mark goes once a confirm link has worked, and stays when it failed', async () => {
    for (const user of [firstMail, laterMail]) {
      const cookies = fakeCookies(cookie('mark-1', firstMail));
      await target(CONFIRM, fakeAuth(null, user), cookies);
      expect(cookies.delete.mock.calls).toEqual([['attendo-sign-up']]);
    }
    const kept = fakeCookies(cookie('mark-1', firstMail));
    await target(CONFIRM, fakeAuth({ code: 'otp_expired', message: 'fake' }), kept);
    await target('token_hash=h1&type=recovery', fakeAuth(), kept);
    expect(kept.delete).not.toHaveBeenCalled();
  });

  it('AUTH-F-004 a recovery link goes to /reset-password', async () => {
    const auth = fakeAuth(null, laterMail);
    expect(await target('token_hash=h1&type=recovery')).toBe('/reset-password');
    // Supabase itself has dropped the old password by then.
    const kept = fakeCookies(cookie('mark-2', laterMail));
    expect(await target('token_hash=h1&type=recovery', auth, kept)).toBe('/reset-password');
    expect(auth.updateUser).not.toHaveBeenCalled();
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
