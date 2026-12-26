import 'server-only';
import { landingFor, viewerOf } from '../../../lib/routing/access';
import { forgotPasswordSchema, resetPasswordSchema } from '../schemas';
import type { AuthDeps } from './deps';
import {
  fail,
  invalidInput,
  isEmailRateLimited,
  isRateLimited,
  type AuthFailure,
  type AuthResult,
} from './result';

// AUTH-F-004 and SEC-S-014: "Forgot password" asks for the email (with Turnstile, 3 an hour per
// email) and always gives the same answer. The link (single use, 1 hour, set in Supabase Auth)
// comes back through the callback to /reset-password, where the new password gets the AUTH-F-001
// rules and the leaked-password check (D1); then every other session is signed out (SEC-S-015).

/**
 * D1: AUTH-104 when the password is in a known breach. When the API doesn't answer, the password
 * is allowed and a counter is logged.
 */
export async function checkBreached(
  password: string,
  route: string,
  deps: AuthDeps,
): Promise<AuthFailure | null> {
  const breached = await deps.breaches.isBreached(password);
  if (breached === null) deps.warn(route, 'pwned_unavailable');
  return breached ? fail('AUTH-104', { fields: ['password'], breached: true }) : null;
}

export async function forgotPassword(input: unknown, deps: AuthDeps): Promise<AuthResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  const { email, turnstileToken } = parsed.data;

  if (!(await deps.turnstile.verify(turnstileToken, deps.ip))) {
    return fail('AUTH-108', { fields: ['turnstileToken'] });
  }
  if (!(await deps.limiter.allow('passwordReset', email))) return fail('SYS-429');

  const { error } = await deps.supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${deps.origin}/auth/callback?next=/reset-password`,
  });
  if (error) {
    // "If an account exists, we've sent a link", whatever happened (no account enumeration):
    // Supabase's mail limit counts only addresses with an account, so it gets the same answer.
    if (isEmailRateLimited(error.code)) {
      deps.warn('/forgot-password', 'email_rate_limited');
    } else if (isRateLimited(error.code)) {
      return fail('SYS-429');
    } else {
      deps.warn('/forgot-password', 'reset_failed');
    }
  }
  return { ok: true };
}

export async function resetPassword(input: unknown, deps: AuthDeps): Promise<AuthResult> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  const { password } = parsed.data;

  // The recovery link signed the visitor in; without that session the link has expired.
  const { data: signedIn, error: userError } = await deps.supabase.auth.getUser();
  if (userError) return fail('AUTH-103');

  const breached = await checkBreached(password, '/reset-password', deps);
  if (breached) return breached;

  const { error } = await deps.supabase.auth.updateUser({ password });
  // The account's own password, typed again, is what the student wants: it stands.
  if (error && error.code !== 'same_password') {
    if (error.code === 'weak_password') return fail('AUTH-104', { fields: ['password'] });
    // With "Secure password change" on, a session older than a day must sign in again first.
    if (
      error.code === 'session_not_found' ||
      error.code === 'session_expired' ||
      error.code === 'reauthentication_needed'
    ) {
      return fail('AUTH-103');
    }
    deps.report(error, 'SYS-500');
    return fail('SYS-500');
  }

  // AUTH-F-004: every other session ends; this one stays signed in.
  const { error: signOutError } = await deps.supabase.auth.signOut({ scope: 'others' });
  if (signOutError) {
    deps.report(signOutError, 'SYS-500');
    // Supabase itself ends them when the password changes, not when it stays the same.
    if (error) return fail('SYS-500');
  }

  // Home, or /welcome or /onboarding first, as after sign-in. Without the profile, /app and the
  // proxy's own redirect, as the page would anyway.
  const { data: profile, error: profileError } = await deps.supabase
    .from('profiles')
    .select('age_confirmed_at, onboarded_at')
    .eq('id', signedIn.user.id)
    .maybeSingle();
  if (profileError) return { ok: true, redirectTo: '/app' };
  return {
    ok: true,
    redirectTo: landingFor('/app', viewerOf(profile, { staff: false, mfa: false })),
  };
}
