import 'server-only';
import { TERMS_VERSION } from '../../../lib/legal';
import { signUpSchema } from '../schemas';
import type { AuthDeps } from './deps';
import { checkBreached } from './password';
import { fail, invalidInput, isEmailRateLimited, isRateLimited, type AuthResult } from './result';
import { verifyRedirect } from './verification';

// AUTH-F-001, AUTH-F-002, AUTH-F-008, AUTH-F-009: email sign-up as a server action, so
// Turnstile and the Upstash limits apply. The consent travels as sign-up metadata, which the
// profile trigger reads (handle_new_user, PRV-P-002). An address that already has an account
// gets the same "check your inbox" answer as a new one.

const ROUTE = '/sign-up';

export async function signUp(input: unknown, deps: AuthDeps): Promise<AuthResult> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);
  const { email, password, displayName, turnstileToken } = parsed.data;

  if (!(await deps.turnstile.verify(turnstileToken, deps.ip))) {
    return fail('AUTH-108', { fields: ['turnstileToken'] });
  }
  if (!(await deps.limiter.allow('signUp', deps.ip ?? 'unknown'))) return fail('SYS-429');

  const breached = await checkBreached(password, ROUTE, deps);
  if (breached) return breached;
  // Last, so a refused password doesn't use it up (ADR-0034). An address with an account counts
  // too, though Supabase sends it nothing: the 4th answer would tell the two apart (AUTH-F-008).
  if (!(await deps.limiter.allow('signUpEmail', email))) return fail('SYS-429');

  const { error } = await deps.supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: verifyRedirect(deps.origin),
      data: { display_name: displayName, age_confirmed: true, terms_version: TERMS_VERSION },
    },
  });
  if (error) {
    if (error.code === 'user_already_exists' || error.code === 'email_exists') return { ok: true };
    if (error.code === 'weak_password') return fail('AUTH-104', { fields: ['password'] });
    // Supabase sends no mail for an address that already has an account, so its mail limit
    // would set new addresses apart: they get the same "check your inbox" (AUTH-F-008).
    if (isEmailRateLimited(error.code)) {
      deps.warn(ROUTE, 'email_rate_limited');
      return { ok: true };
    }
    if (isRateLimited(error.code)) return fail('SYS-429');
    // Anything else (a mail that couldn't be sent, say) can only happen for a new address, so
    // it gets the same answer too; the report tells the Owner. Supabase keeps no account then,
    // so /verify-email also offers signing up again.
    deps.report(error, 'SYS-500');
  }
  return { ok: true };
}
