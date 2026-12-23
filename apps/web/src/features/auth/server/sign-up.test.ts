import { describe, expect, it } from 'vitest';
import { TERMS_VERSION } from '../../../lib/legal';
import { authError, fakeDeps } from '../../../test/auth-fakes';
import { signUp } from './sign-up';

const valid = {
  email: '  New.Student@Example.com ',
  password: 'a long passphrase 42',
  displayName: '  Asha   Rao ',
  ageConfirmed: true,
  termsAccepted: true,
  turnstileToken: 'token-from-the-widget',
};

describe('AUTH-F-001 and AUTH-F-002 sign-up', () => {
  it('AUTH-F-002 sends the normalised details, the consent and the terms version', async () => {
    const { deps, supabase, turnstile } = fakeDeps();
    expect(await signUp(valid, deps)).toEqual({ ok: true });
    expect(turnstile.verify).toHaveBeenCalledWith('token-from-the-widget', '203.0.113.7');
    expect(supabase.auth.signUp).toHaveBeenCalledWith({
      email: 'new.student@example.com',
      password: 'a long passphrase 42',
      options: {
        emailRedirectTo: 'https://attendo.example/auth/callback?next=/onboarding',
        data: { display_name: 'Asha Rao', age_confirmed: true, terms_version: TERMS_VERSION },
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
    expect(await signUp(valid, deps)).toEqual({ ok: true });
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

  it('AUTH-F-008 an address that already has an account gets the same answer as a new one', async () => {
    const { deps, supabase } = fakeDeps();
    supabase.auth.signUp.mockResolvedValue(authError('user_already_exists'));
    expect(await signUp(valid, deps)).toEqual({ ok: true });
    supabase.auth.signUp.mockResolvedValue(authError('email_exists'));
    expect(await signUp(valid, deps)).toEqual({ ok: true });
  });

  it('SEC-S-018 60 students on one network sign up in an hour, the 61st gets SYS-429 (ADR-0034)', async () => {
    const { deps, clock } = fakeDeps();
    const student = (n: number) => ({ ...valid, email: `student${String(n)}@example.com` });
    for (let n = 1; n <= 60; n += 1) {
      expect(await signUp(student(n), deps)).toEqual({ ok: true });
    }
    expect(await signUp(student(61), deps)).toEqual({ ok: false, code: 'SYS-429' });
    expect(await signUp(student(61), { ...deps, ip: '198.51.100.4' })).toEqual({ ok: true });
    clock.advance(60 * 60 * 1000 + 1);
    expect(await signUp(student(62), deps)).toEqual({ ok: true });
  });

  it('SEC-S-018 the 4th sign-up email in an hour for one address gets SYS-429, from any network', async () => {
    const { deps, clock, breaches, supabase } = fakeDeps();
    // A refused password sends no email, so it doesn't count.
    breaches.isBreached.mockResolvedValueOnce(true);
    expect(await signUp(valid, deps)).toMatchObject({ code: 'AUTH-104' });
    for (const ip of ['203.0.113.7', '198.51.100.4', '192.0.2.9']) {
      expect(await signUp(valid, { ...deps, ip })).toEqual({ ok: true });
    }
    expect(await signUp(valid, { ...deps, ip: '192.0.2.10' })).toEqual({
      ok: false,
      code: 'SYS-429',
    });
    expect(supabase.auth.signUp).toHaveBeenCalledTimes(3);
    clock.advance(60 * 60 * 1000 + 1);
    expect(await signUp(valid, deps)).toEqual({ ok: true });
  });

  it('SEC-S-018 AUTH-F-008 an address with an account meets the same limit as a new one', async () => {
    const { deps, supabase } = fakeDeps();
    supabase.auth.signUp.mockResolvedValue(authError('user_already_exists'));
    for (let attempt = 0; attempt < 3; attempt += 1) {
      expect(await signUp(valid, deps)).toEqual({ ok: true });
    }
    expect(await signUp(valid, deps)).toEqual({ ok: false, code: 'SYS-429' });
  });

  it('AUTH-F-008 the Supabase mail limit answers like a sent mail, so it reveals no account', async () => {
    const { deps, supabase, warnings } = fakeDeps();
    supabase.auth.signUp.mockResolvedValue(authError('over_email_send_rate_limit'));
    expect(await signUp(valid, deps)).toEqual({ ok: true });
    expect(warnings).toEqual(['/sign-up email_rate_limited']);
  });

  it('SEC-S-025 AUTH-F-008 Supabase errors map to codes; an unknown one is reported but answers like a sent mail', async () => {
    const { deps, supabase, reports } = fakeDeps();
    supabase.auth.signUp.mockResolvedValue(authError('weak_password'));
    expect(await signUp(valid, deps)).toMatchObject({ code: 'AUTH-104' });
    supabase.auth.signUp.mockResolvedValue(authError('over_request_rate_limit'));
    expect(await signUp(valid, deps)).toEqual({ ok: false, code: 'SYS-429' });
    supabase.auth.signUp.mockResolvedValue(authError('unexpected_failure'));
    // A failure such as an unsent mail can only happen for a new address (AUTH-F-008).
    const result = await signUp(valid, deps);
    expect(result).toEqual({ ok: true });
    expect(JSON.stringify(result)).not.toContain('fake');
    expect(reports).toEqual(['SYS-500']);
  });
});
