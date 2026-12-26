import { describe, expect, it } from 'vitest';
import { authError, fakeDeps } from '../../../test/auth-fakes';
import { resendVerification } from './verification';

const request = { email: 'student@example.com' };

describe('AUTH-F-003 resend the verification email', () => {
  it('AUTH-F-003 sends a new link back through the callback to onboarding', async () => {
    const { deps, supabase, renewSignUpMark } = fakeDeps();
    expect(await resendVerification(request, deps)).toEqual({ ok: true });
    expect(supabase.auth.resend).toHaveBeenCalledWith({
      type: 'signup',
      email: 'student@example.com',
      options: { emailRedirectTo: 'https://attendo.example/auth/callback?next=/onboarding' },
    });
    // So the link goes straight on in the browser that signed up (sign-up-mark.ts).
    expect(renewSignUpMark).toHaveBeenCalledTimes(1);
  });

  it('AUTH-F-003 at most 1 a minute, then 3 an hour (SEC-S-018), then 5 a day', async () => {
    const { deps, clock, supabase } = fakeDeps();
    const minute = 60 * 1000;
    expect(await resendVerification(request, deps)).toEqual({ ok: true });
    expect(await resendVerification(request, deps)).toEqual({ ok: false, code: 'SYS-429' });

    clock.advance(minute + 1);
    expect(await resendVerification(request, deps)).toEqual({ ok: true });
    clock.advance(minute + 1);
    expect(await resendVerification(request, deps)).toEqual({ ok: true });
    clock.advance(minute + 1);
    // The 4th within the hour.
    expect(await resendVerification(request, deps)).toEqual({ ok: false, code: 'SYS-429' });

    clock.advance(60 * minute);
    expect(await resendVerification(request, deps)).toEqual({ ok: true });
    clock.advance(minute + 1);
    expect(await resendVerification(request, deps)).toEqual({ ok: true });
    clock.advance(60 * minute);
    // The 6th within the day.
    expect(await resendVerification(request, deps)).toEqual({ ok: false, code: 'SYS-429' });
    expect(supabase.auth.resend).toHaveBeenCalledTimes(5);
  });

  it('AUTH-F-008 the answer is the same for an address with no account', async () => {
    const { deps, supabase, warnings, renewSignUpMark } = fakeDeps();
    supabase.auth.resend.mockResolvedValue(authError('user_not_found'));
    expect(await resendVerification(request, deps)).toEqual({ ok: true });
    expect(warnings).toEqual(['/verify-email resend_failed']);
    supabase.auth.resend.mockResolvedValue(authError('over_email_send_rate_limit'));
    expect(await resendVerification({ email: 'other@example.com' }, deps)).toEqual({ ok: true });
    expect(warnings).toEqual(['/verify-email resend_failed', '/verify-email email_rate_limited']);
    supabase.auth.resend.mockResolvedValue(authError('over_request_rate_limit'));
    expect(await resendVerification({ email: 'third@example.com' }, deps)).toEqual({
      ok: false,
      code: 'SYS-429',
    });
    // No mail went out.
    expect(renewSignUpMark).not.toHaveBeenCalled();
  });

  it('SEC-S-007 a malformed email is refused', async () => {
    const { deps } = fakeDeps();
    expect(await resendVerification({ email: 'nope' }, deps)).toMatchObject({ code: 'SYS-900' });
  });
});
