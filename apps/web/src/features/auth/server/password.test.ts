import { describe, expect, it } from 'vitest';
import { authError, fakeDeps } from '../../../test/auth-fakes';
import { forgotPassword, resetPassword } from './password';

const request = { email: 'Student@Example.com', turnstileToken: 'token' };

describe('AUTH-F-004 forgot password', () => {
  it('AUTH-F-004 sends the reset link back through the callback to /reset-password', async () => {
    const { deps, supabase } = fakeDeps();
    expect(await forgotPassword(request, deps)).toEqual({ ok: true });
    expect(supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith('student@example.com', {
      redirectTo: 'https://attendo.example/auth/callback?next=/reset-password',
    });
  });

  it('SEC-S-014 the answer is the same whether or not the address has an account', async () => {
    const { deps, supabase, warnings } = fakeDeps();
    supabase.auth.resetPasswordForEmail.mockResolvedValue(authError('user_not_found'));
    expect(await forgotPassword(request, deps)).toEqual({ ok: true });
    expect(warnings).toEqual(['/forgot-password reset_failed']);
  });

  it('AUTH-F-004 a failed Turnstile check gets AUTH-108', async () => {
    const { deps, turnstile, supabase } = fakeDeps();
    turnstile.verify.mockResolvedValue(false);
    expect(await forgotPassword(request, deps)).toMatchObject({ code: 'AUTH-108' });
    expect(supabase.auth.resetPasswordForEmail).not.toHaveBeenCalled();
  });

  it('SEC-S-018 the 4th request in an hour for one email gets SYS-429', async () => {
    const { deps, supabase } = fakeDeps();
    for (let attempt = 0; attempt < 3; attempt += 1) {
      expect(await forgotPassword(request, deps)).toEqual({ ok: true });
    }
    expect(await forgotPassword(request, deps)).toEqual({ ok: false, code: 'SYS-429' });
    supabase.auth.resetPasswordForEmail.mockResolvedValue(authError('over_request_rate_limit'));
    expect(await forgotPassword({ ...request, email: 'other@example.com' }, deps)).toEqual({
      ok: false,
      code: 'SYS-429',
    });
  });

  it('AUTH-F-008 SEC-S-014 the Supabase mail limit, which only an existing account reaches, answers like a sent link', async () => {
    const { deps, supabase, warnings } = fakeDeps();
    supabase.auth.resetPasswordForEmail.mockResolvedValue(authError('over_email_send_rate_limit'));
    expect(await forgotPassword(request, deps)).toEqual({ ok: true });
    expect(warnings).toEqual(['/forgot-password email_rate_limited']);
  });

  it('SEC-S-007 a malformed email is refused before anything is sent', async () => {
    const { deps, turnstile } = fakeDeps();
    expect(await forgotPassword({ ...request, email: 'nope' }, deps)).toEqual({
      ok: false,
      code: 'SYS-900',
      fields: ['email'],
    });
    expect(turnstile.verify).not.toHaveBeenCalled();
  });
});

describe('AUTH-F-004 reset password', () => {
  const password = { password: 'a brand new passphrase' };

  it('SEC-S-015 sets the password, then signs out every other session', async () => {
    const { deps, supabase } = fakeDeps();
    expect(await resetPassword(password, deps)).toEqual({ ok: true, redirectTo: '/app' });
    expect(supabase.auth.updateUser).toHaveBeenCalledWith(password);
    expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'others' });
  });

  it('4.3 a student not yet onboarded goes on to /onboarding; without the profile, /app', async () => {
    const { deps, supabase } = fakeDeps();
    supabase.profile.onboarded_at = null;
    expect(await resetPassword(password, deps)).toEqual({ ok: true, redirectTo: '/onboarding' });
    supabase.maybeSingle.mockResolvedValueOnce({ data: null, error: { message: 'fake down' } });
    expect(await resetPassword(password, deps)).toEqual({ ok: true, redirectTo: '/app' });
  });

  it('AUTH-F-004 the new password gets the AUTH-F-001 rules and the breach check', async () => {
    const { deps, breaches, supabase } = fakeDeps();
    expect(await resetPassword({ password: 'short' }, deps)).toMatchObject({ code: 'AUTH-104' });
    breaches.isBreached.mockResolvedValue(true);
    expect(await resetPassword(password, deps)).toMatchObject({ code: 'AUTH-104', breached: true });
    expect(supabase.auth.updateUser).not.toHaveBeenCalled();
  });

  it('SEC-S-014 without the session from the link, the link has expired: AUTH-103', async () => {
    const { deps, supabase } = fakeDeps();
    supabase.auth.getUser.mockResolvedValue(authError('session_not_found'));
    expect(await resetPassword(password, deps)).toEqual({ ok: false, code: 'AUTH-103' });
  });

  it("AUTH-F-004 SEC-S-015 the account's own password, typed again, stands, and the other sessions end", async () => {
    const { deps, supabase, reports } = fakeDeps();
    supabase.auth.updateUser.mockResolvedValue(authError('same_password'));
    expect(await resetPassword(password, deps)).toEqual({ ok: true, redirectTo: '/app' });
    expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'others' });
    expect(reports).toEqual([]);
  });

  it('SEC-S-025 Supabase refusals map to codes', async () => {
    const { deps, supabase, reports } = fakeDeps();
    supabase.auth.updateUser.mockResolvedValue(authError('weak_password'));
    expect(await resetPassword(password, deps)).toMatchObject({ code: 'AUTH-104' });
    supabase.auth.updateUser.mockResolvedValue(authError('session_expired'));
    expect(await resetPassword(password, deps)).toEqual({ ok: false, code: 'AUTH-103' });
    // "Secure password change": a session older than a day signs in again first.
    supabase.auth.updateUser.mockResolvedValue(authError('reauthentication_needed'));
    expect(await resetPassword(password, deps)).toEqual({ ok: false, code: 'AUTH-103' });
    supabase.auth.updateUser.mockResolvedValue(authError('unexpected_failure'));
    expect(await resetPassword(password, deps)).toEqual({ ok: false, code: 'SYS-500' });
    expect(reports).toEqual(['SYS-500']);
  });

  it('AUTH-F-004 a failed sign-out of the other sessions is reported, and the new password stands', async () => {
    const { deps, supabase, reports } = fakeDeps();
    supabase.auth.signOut.mockResolvedValue({ error: { code: 'x', message: 'fake' } });
    expect(await resetPassword(password, deps)).toEqual({ ok: true, redirectTo: '/app' });
    expect(reports).toEqual(['SYS-500']);
    // Supabase ends them itself when the password changes. When it stays, they are still signed in.
    supabase.auth.updateUser.mockResolvedValue(authError('same_password'));
    expect(await resetPassword(password, deps)).toEqual({ ok: false, code: 'SYS-500' });
    expect(reports).toEqual(['SYS-500', 'SYS-500']);
  });
});
