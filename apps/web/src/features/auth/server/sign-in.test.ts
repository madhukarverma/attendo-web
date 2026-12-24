import { describe, expect, it } from 'vitest';
import { authError, fakeDeps } from '../../../test/auth-fakes';
import { signIn } from './sign-in';

const valid = { email: 'student@example.com', password: 'a long passphrase 42' };

describe('AUTH-F-009 email sign-in', () => {
  it('AUTH-F-009 signs in and goes to /app, or to a safe next path', async () => {
    const { deps, supabase } = fakeDeps();
    expect(await signIn(valid, deps)).toEqual({ ok: true, redirectTo: '/app' });
    expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith(valid);
    expect(await signIn({ ...valid, next: '/app/classes?day=mon' }, deps)).toEqual({
      ok: true,
      redirectTo: '/app/classes?day=mon',
    });
  });

  it('4.3 a student not yet onboarded lands on /onboarding, one without consent on /welcome', async () => {
    const { deps, supabase } = fakeDeps();
    supabase.profile.onboarded_at = null;
    expect(await signIn(valid, deps)).toEqual({ ok: true, redirectTo: '/onboarding' });
    // An open page needs neither, so it stays.
    expect(await signIn({ ...valid, next: '/help' }, deps)).toEqual({
      ok: true,
      redirectTo: '/help',
    });
    supabase.profile.age_confirmed_at = null;
    expect(await signIn({ ...valid, next: '/app/classes' }, deps)).toEqual({
      ok: true,
      redirectTo: '/welcome',
    });
  });

  it('4.3 a next path to another site is ignored', async () => {
    const { deps } = fakeDeps();
    for (const next of ['https://evil.example', '//evil.example', '/\\evil.example']) {
      expect(await signIn({ ...valid, next }, deps)).toEqual({ ok: true, redirectTo: '/app' });
    }
  });

  it('AUTH-F-008 a wrong password and a malformed email get the same AUTH-101', async () => {
    const { deps, supabase } = fakeDeps();
    supabase.auth.signInWithPassword.mockResolvedValue(authError('invalid_credentials'));
    const wrong = await signIn(valid, deps);
    const malformed = await signIn({ ...valid, email: 'not an email' }, deps);
    expect(wrong).toEqual({ ok: false, code: 'AUTH-101', fields: ['email', 'password'] });
    expect(malformed).toEqual(wrong);
  });

  it('SEC-S-018 AUTH-F-009 the 6th sign-in in 10 minutes from one IP for one email gets AUTH-105', async () => {
    const { deps, clock, supabase } = fakeDeps();
    supabase.auth.signInWithPassword.mockResolvedValue(authError('invalid_credentials'));
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect(await signIn(valid, deps)).toMatchObject({ code: 'AUTH-101' });
    }
    expect(await signIn(valid, deps)).toEqual({ ok: false, code: 'AUTH-105' });
    expect(supabase.auth.signInWithPassword).toHaveBeenCalledTimes(5);

    // Another email from the same address has its own window; this one opens after 10 minutes.
    expect(await signIn({ ...valid, email: 'other@example.com' }, deps)).toMatchObject({
      code: 'AUTH-101',
    });
    clock.advance(10 * 60 * 1000 + 1);
    expect(await signIn(valid, deps)).toMatchObject({ code: 'AUTH-101' });
  });

  it('AUTH-F-003 an unverified email gets AUTH-102 and a new verification link', async () => {
    const { deps, supabase } = fakeDeps();
    supabase.auth.signInWithPassword.mockResolvedValue(authError('email_not_confirmed'));
    expect(await signIn(valid, deps)).toEqual({ ok: false, code: 'AUTH-102' });
    expect(supabase.auth.resend).toHaveBeenCalledWith({
      type: 'signup',
      email: 'student@example.com',
      options: { emailRedirectTo: 'https://attendo.example/auth/callback?next=/onboarding' },
    });
  });

  it('AUTH-109 a suspended account is signed out again and told until when', async () => {
    const { deps, supabase } = fakeDeps();
    supabase.profile.suspended_until = '2027-01-31T18:30:00+00:00';
    expect(await signIn(valid, deps)).toEqual({
      ok: false,
      code: 'AUTH-109',
      // Midnight in India.
      until: '1 Feb 2027',
    });
    expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });

    // A suspension that has ended doesn't stop anyone.
    supabase.profile.suspended_until = '2026-01-01T00:00:00+00:00';
    expect(await signIn(valid, deps)).toEqual({ ok: true, redirectTo: '/app' });
  });

  it('SEC-S-004 when the profile cannot be read, the sign-in does not stand (fails closed)', async () => {
    const { deps, supabase, reports } = fakeDeps();
    supabase.maybeSingle.mockResolvedValueOnce({ data: null, error: { message: 'fake down' } });
    const result = await signIn(valid, deps);
    expect(result).toEqual({ ok: false, code: 'SYS-500' });
    expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(reports).toEqual(['SYS-500']);
  });

  it('SEC-S-025 Supabase limits become AUTH-105, anything else SYS-500 with a report', async () => {
    const { deps, supabase, reports } = fakeDeps();
    supabase.auth.signInWithPassword.mockResolvedValue(authError('over_request_rate_limit'));
    expect(await signIn(valid, deps)).toEqual({ ok: false, code: 'AUTH-105' });
    supabase.auth.signInWithPassword.mockResolvedValue(authError('unexpected_failure'));
    expect(await signIn(valid, deps)).toEqual({ ok: false, code: 'SYS-500' });
    expect(reports).toEqual(['SYS-500']);
  });
});
