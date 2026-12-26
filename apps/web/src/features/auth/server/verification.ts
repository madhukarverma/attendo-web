import 'server-only';
import { resendVerificationSchema } from '../schemas';
import type { AuthDeps } from './deps';
import { fail, invalidInput, isEmailRateLimited, isRateLimited, type AuthResult } from './result';

// AUTH-F-003: "Resend email" on /verify-email, at most 1 a minute, 5 a day and 3 an hour per
// email (SEC-S-018). The answer is the same whether or not the address has an account.

const ROUTE = '/verify-email';

/** The link in the verification email: back through the callback to onboarding. */
export function verifyRedirect(origin: string): string {
  return `${origin}/auth/callback?next=/onboarding`;
}

/** Asks Supabase for a new verification email when the limits allow (SYS-429 when not). */
export async function sendVerification(email: string, deps: AuthDeps): Promise<AuthResult> {
  // In order, so a refusal by the short window doesn't use up the longer ones.
  for (const window of ['resendMinute', 'resend', 'resendDay'] as const) {
    if (!(await deps.limiter.allow(window, email))) return fail('SYS-429');
  }
  const { error } = await deps.supabase.auth.resend({
    type: 'signup',
    email,
    options: { emailRedirectTo: verifyRedirect(deps.origin) },
  });
  if (!error) {
    deps.renewSignUpMark();
  } else if (isEmailRateLimited(error.code)) {
    deps.warn(ROUTE, 'email_rate_limited');
  } else if (isRateLimited(error.code)) {
    return fail('SYS-429');
  } else {
    // Anything else (an address with no account among them) gets the same answer.
    deps.warn(ROUTE, 'resend_failed');
  }
  return { ok: true };
}

export async function resendVerification(input: unknown, deps: AuthDeps): Promise<AuthResult> {
  const parsed = resendVerificationSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  return sendVerification(parsed.data.email, deps);
}
