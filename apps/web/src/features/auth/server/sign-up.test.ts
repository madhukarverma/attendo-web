import { describe, expect, it } from 'vitest';
import { TERMS_VERSION } from '../../../lib/legal';
import { authError, fakeDeps, type FakeSupabase } from '../../../test/auth-fakes';
import { signUp } from './sign-up';

const valid = {
  email: '  New.Student@Example.com ',
  password: 'a long passphrase 42',
  displayName: '  Asha   Rao ',
  ageConfirmed: true,
  termsAccepted: true,
  turnstileToken: 'token-from-the-widget',
};

/** A mail is on its way to a new address. */
const SENT = { ok: true, redirectTo: '/verify-email' };
/** The address had signed up before and still waits to be confirmed. */
const WAITING = { ok: true, redirectTo: '/verify-email?again=1' };
const EXISTS = { ok: false, code: 'AUTH-110', fields: ['email'] };

/** Supabase's answer for a waiting address: the account of its first sign-up. */
const waiting = (metadata: { sign_up?: string } = { sign_up: 'the first mark' }) => ({
  data: { user: { id: 'u', identities: [{}], user_metadata: metadata } },
  error: null,
});
/** What a sign-in to it says: whether the password is the first sign-up's. */
const SAME = authError('email_not_confirmed');
const ANOTHER = authError('invalid_credentials');
const JUST_SENT = authError(
  'over_email_send_rate_limit',
  'For security purposes, you can only request this after 42 seconds.',
);

/** The mark that went to Supabase with the last sign-up. */
function sentMark(supabase: FakeSupabase): unknown {
  return supabase.auth.signUp.mock.lastCall?.[0].options.data.sign_up;
}

describe('AUTH-F-001 and AUTH-F-002 sign-up', () => {
  it('AUTH-F-002 sends the normalised details, the consent and the terms version', async () => {
    const { deps, supabase, turnstile, marks } = fakeDeps();
    expect(await signUp(valid, deps)).toEqual(SENT);
    expect(turnstile.verify).toHaveBeenCalledWith('token-from-the-widget', '203.0.113.7');
    expect(supabase.auth.signUp).toHaveBeenCalledWith({
      email: 'new.student@example.com',
      password: 'a long passphrase 42',
      options: {
        emailRedirectTo: 'https://attendo.example/auth/callback?next=/onboarding',
        data: {
          display_name: 'Asha Rao',
          age_confirmed: true,
          terms_version: TERMS_VERSION,
          sign_up: marks[0],
        },
      },
    });
  });

  it('AUTH-F-001 a 9-character password gets AUTH-104 and nothing is sent', async () => {
    const { deps, supabase } = fakeDeps();
    expect(await signUp({ ...valid, password: 'ninechars' }, deps)).toEqual({
      ok: false,
      code: 'AUTH-104',
      fields: ['password'],
    });
    expect(supabase.auth.signUp).not.toHaveBeenCalled();
  });

  it('AUTH-F-001 D1 a password from a known breach gets AUTH-104, marked as breached', async () => {
    const { deps, breaches, supabase } = fakeDeps();
    breaches.isBreached.mockResolvedValue(true);
    expect(await signUp(valid, deps)).toEqual({
      ok: false,
      code: 'AUTH-104',
      fields: ['password'],
      breached: true,
    });
    expect(supabase.auth.signUp).not.toHaveBeenCalled();
  });

  it('AUTH-F-001 D1 when the breach check does not answer, the password is allowed and counted', async () => {
    const { deps, breaches, warnings } = fakeDeps();
    breaches.isBreached.mockResolvedValue(null);
    expect(await signUp(valid, deps)).toEqual(SENT);
    expect(warnings).toEqual(['/sign-up pwned_unavailable']);
  });

  it('AUTH-F-002 a failed Turnstile check gets AUTH-108', async () => {
    const { deps, turnstile, supabase } = fakeDeps();
    turnstile.verify.mockResolvedValue(false);
    expect(await signUp(valid, deps)).toEqual({
      ok: false,
      code: 'AUTH-108',
      fields: ['turnstileToken'],
    });
    expect(supabase.auth.signUp).not.toHaveBeenCalled();
  });

  it('AUTH-F-002 without the 18+ confirmation or the terms nothing is sent', async () => {
    const { deps, supabase } = fakeDeps();
    const result = await signUp({ ...valid, ageConfirmed: false, termsAccepted: false }, deps);
    expect(result).toEqual({
      ok: false,
      code: 'SYS-900',
      fields: ['ageConfirmed', 'termsAccepted'],
    });
    expect(supabase.auth.signUp).not.toHaveBeenCalled();
  });

  it('SEC-S-007 an unknown key or a one-letter name is refused', async () => {
    const { deps } = fakeDeps();
    expect(await signUp({ ...valid, role: 'admin' }, deps)).toMatchObject({ code: 'SYS-900' });
    expect(await signUp({ ...valid, displayName: ' A ' }, deps)).toMatchObject({
      code: 'SYS-900',
      fields: ['displayName'],
    });
  });

  it('AUTH-F-008 an address that has an account gets AUTH-110, whichever way Supabase puts it', async () => {
    const { deps, supabase } = fakeDeps();
    // The hosted projects: a made-up user that no one can sign in to, and no mail.
    supabase.auth.signUp.mockResolvedValueOnce({
      data: { user: { id: 'made-up', identities: [], user_metadata: {} } },
      error: null,
    });
    expect(await signUp(valid, deps)).toEqual(EXISTS);
    supabase.auth.signUp.mockResolvedValueOnce(authError('user_already_exists'));
    expect(await signUp(valid, deps)).toEqual(EXISTS);
    supabase.auth.signUp.mockResolvedValueOnce(authError('email_exists'));
    expect(await signUp(valid, deps)).toEqual(EXISTS);
  });

  it('AUTH-F-003 a waiting address that signs up with the same password keeps its first mark', async () => {
    const { deps, supabase, marks } = fakeDeps();
    supabase.auth.signUp.mockResolvedValue(waiting());
    supabase.auth.signInWithPassword.mockResolvedValue(SAME);
    expect(await signUp(valid, deps)).toEqual(WAITING);
    expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'new.student@example.com',
      password: 'a long passphrase 42',
    });
    // The confirm link then goes straight on (callback.test.ts).
    expect(marks).toEqual(['the first mark']);
  });

  it('AUTH-F-003 with another password it keeps the mark of this sign-up, which the account lacks', async () => {
    const { deps, supabase, marks } = fakeDeps();
    for (const [account, signIn] of [
      [waiting(), ANOTHER],
      // Not known: better to ask for a password once too often.
      [waiting(), authError('over_request_rate_limit')],
      // An account from before the marks has none to keep.
      [waiting({}), SAME],
    ] as const) {
      supabase.auth.signUp.mockResolvedValueOnce(account);
      supabase.auth.signInWithPassword.mockResolvedValueOnce(signIn);
      expect(await signUp(valid, deps)).toEqual(WAITING);
      expect(marks.at(-1)).toBe(sentMark(supabase));
    }
    expect(new Set(marks).size).toBe(3);
  });

  it("AUTH-F-003 within a minute of the last mail, that mail's link is the one to open", async () => {
    const { deps, supabase, marks, warnings } = fakeDeps();
    supabase.auth.signUp.mockResolvedValue(JUST_SENT);
    supabase.auth.signInWithPassword.mockResolvedValue(SAME);
    expect(await signUp(valid, deps)).toEqual(WAITING);
    // The browser keeps what it has: nothing changed.
    expect(marks).toEqual([]);
    expect(warnings).toEqual([]);
  });

  it('AUTH-F-003 another password within that minute is refused, not dropped without a word', async () => {
    const { deps, supabase, warnings } = fakeDeps();
    supabase.auth.signUp.mockResolvedValue(JUST_SENT);
    supabase.auth.signInWithPassword.mockResolvedValue(ANOTHER);
    expect(await signUp(valid, deps)).toEqual({ ok: false, code: 'SYS-429' });
    expect(warnings).toEqual([]);
  });

  // The mail of a stranger's sign-up may be waiting in the inbox, and the student opens it.
  it('AUTH-F-003 every refusal leaves a mark that no account has, so a waiting link asks', async () => {
    const { deps, supabase, turnstile, breaches, marks } = fakeDeps();
    turnstile.verify.mockResolvedValueOnce(false);
    expect(await signUp(valid, deps)).toMatchObject({ code: 'AUTH-108' });
    breaches.isBreached.mockResolvedValueOnce(true);
    expect(await signUp(valid, deps)).toMatchObject({ code: 'AUTH-104' });
    expect(marks).toHaveLength(2);

    supabase.auth.signUp.mockResolvedValueOnce(JUST_SENT);
    supabase.auth.signInWithPassword.mockResolvedValueOnce(ANOTHER);
    expect(await signUp(valid, deps)).toMatchObject({ code: 'SYS-429' });
    expect(marks.at(-1)).toBe(sentMark(supabase));
    supabase.auth.signUp.mockResolvedValue(authError('unexpected_failure'));
    for (let attempt = 0; attempt < 2; attempt += 1) {
      expect(await signUp(valid, deps)).toMatchObject({ code: 'SYS-500' });
    }
    // The 4th in an hour for one address doesn't reach Supabase.
    expect(await signUp(valid, deps)).toMatchObject({ code: 'SYS-429' });
    expect(supabase.auth.signUp).toHaveBeenCalledTimes(3);
    expect(new Set(marks).size).toBe(6);
  });

  it('AUTH-F-008 a new address and one with an account try no sign-in', async () => {
    const { deps, supabase, marks } = fakeDeps();
    expect(await signUp(valid, deps)).toEqual(SENT);
    expect(marks).toEqual([sentMark(supabase)]);
    supabase.auth.signUp.mockResolvedValueOnce(authError('user_already_exists'));
    expect(await signUp(valid, deps)).toEqual(EXISTS);
    expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it('SEC-S-018 60 students on one network sign up in an hour, the 61st gets SYS-429 (ADR-0034)', async () => {
    const { deps, clock } = fakeDeps();
    const student = (n: number) => ({ ...valid, email: `student${String(n)}@example.com` });
    for (let n = 1; n <= 60; n += 1) {
      expect(await signUp(student(n), deps)).toEqual(SENT);
    }
    expect(await signUp(student(61), deps)).toEqual({ ok: false, code: 'SYS-429' });
    expect(await signUp(student(61), { ...deps, ip: '198.51.100.4' })).toEqual(SENT);
    clock.advance(60 * 60 * 1000 + 1);
    expect(await signUp(student(62), deps)).toEqual(SENT);
  });

  it('SEC-S-018 the 4th sign-up email in an hour for one address gets SYS-429, from any network', async () => {
    const { deps, clock, breaches, supabase } = fakeDeps();
    // A refused password sends no email, so it doesn't count.
    breaches.isBreached.mockResolvedValueOnce(true);
    expect(await signUp(valid, deps)).toMatchObject({ code: 'AUTH-104' });
    for (const ip of ['203.0.113.7', '198.51.100.4', '192.0.2.9']) {
      expect(await signUp(valid, { ...deps, ip })).toEqual(SENT);
    }
    expect(await signUp(valid, { ...deps, ip: '192.0.2.10' })).toEqual({
      ok: false,
      code: 'SYS-429',
    });
    expect(supabase.auth.signUp).toHaveBeenCalledTimes(3);
    clock.advance(60 * 60 * 1000 + 1);
    expect(await signUp(valid, deps)).toEqual(SENT);
  });

  it('SEC-S-018 AUTH-F-008 one address can be asked about 3 times an hour', async () => {
    const { deps, supabase } = fakeDeps();
    supabase.auth.signUp.mockResolvedValue(authError('user_already_exists'));
    for (let attempt = 0; attempt < 3; attempt += 1) {
      expect(await signUp(valid, deps)).toEqual(EXISTS);
    }
    expect(await signUp(valid, deps)).toEqual({ ok: false, code: 'SYS-429' });
  });

  it("AUTH-F-008 with the hour's mails used up, no mail comes, and the form says so", async () => {
    const { deps, supabase, warnings } = fakeDeps();
    supabase.auth.signUp.mockResolvedValue(
      authError('over_email_send_rate_limit', 'email rate limit exceeded'),
    );
    expect(await signUp(valid, deps)).toEqual({ ok: false, code: 'SYS-429' });
    expect(warnings).toEqual(['/sign-up email_rate_limited']);
  });

  it('SEC-S-025 AUTH-F-008 Supabase errors map to codes; an unknown one, such as an unsent mail, is reported', async () => {
    const { deps, supabase, reports } = fakeDeps();
    supabase.auth.signUp.mockResolvedValue(authError('weak_password'));
    expect(await signUp(valid, deps)).toMatchObject({ code: 'AUTH-104' });
    supabase.auth.signUp.mockResolvedValue(authError('over_request_rate_limit'));
    expect(await signUp(valid, deps)).toEqual({ ok: false, code: 'SYS-429' });
    supabase.auth.signUp.mockResolvedValue(authError('unexpected_failure'));
    expect(await signUp(valid, deps)).toEqual({ ok: false, code: 'SYS-500' });
    expect(reports).toEqual(['SYS-500']);
  });
});
