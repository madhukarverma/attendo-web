import 'server-only';
import { TERMS_VERSION } from '../../../lib/legal';
import { signUpSchema } from '../schemas';
import type { AuthDeps } from './deps';
import { checkBreached } from './password';
import { fail, invalidInput, isEmailRateLimited, isRateLimited, type AuthResult } from './result';
import { verifyRedirect } from './verification';

// AUTH-F-001, AUTH-F-002, AUTH-F-008, AUTH-F-009: email sign-up as a server action, so
// Turnstile and the Upstash limits apply. The consent travels as sign-up metadata, which the
// profile trigger reads (handle_new_user, PRV-P-002). One email has one account: an address that
// has one, made with Google or with a password, gets AUTH-110 here, and /verify-email opens only
// when a mail is in its inbox or on its way (ADR-0037).

const ROUTE = '/sign-up';

/** Supabase's refusal to send a second mail within a minute: the first one is on its way. */
function justSent(error: { code?: string; message: string }): boolean {
  return isEmailRateLimited(error.code) && /after \d+ second/u.test(error.message);
}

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
  // Last, so a refused password doesn't use it up (ADR-0034). It also limits how often anyone
  // can ask about one address.
  if (!(await deps.limiter.allow('signUpEmail', email))) return fail('SYS-429');

  const mark = crypto.randomUUID();
  const { data, error } = await deps.supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: verifyRedirect(deps.origin),
      data: {
        display_name: displayName,
        age_confirmed: true,
        terms_version: TERMS_VERSION,
        sign_up: mark,
      },
    },
  });
  // For an address with an account, Supabase answers with an error or with a made-up user that
  // has no way to sign in: which one depends on the project's settings.
  if (
    error?.code === 'user_already_exists' ||
    error?.code === 'email_exists' ||
    data.user?.identities?.length === 0
  ) {
    return fail('AUTH-110', { fields: ['email'] });
  }
  if (error && !justSent(error)) {
    if (error.code === 'weak_password') return fail('AUTH-104', { fields: ['password'] });
    if (isRateLimited(error.code)) {
      // The hour's mails are used up, for every student: the log tells the Owner.
      if (isEmailRateLimited(error.code)) deps.warn(ROUTE, 'email_rate_limited');
      return fail('SYS-429');
    }
    // Such as a mail that couldn't be sent: Supabase keeps no account then.
    deps.report(error, 'SYS-500');
    return fail('SYS-500');
  }

  deps.keepSignUpMark(mark);
  // An address still waiting to be confirmed keeps its first sign-up, and that one's mark.
  const again = data.user?.user_metadata.sign_up !== mark;
  return { ok: true, redirectTo: again ? '/verify-email?again=1' : '/verify-email' };
}
