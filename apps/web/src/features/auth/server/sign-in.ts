import 'server-only';
import { formatDate } from '../../../lib/dates';
import { landingFor, viewerOf } from '../../../lib/routing/access';
import { safeNextPath } from '../../../lib/security/safe-next';
import { signInSchema } from '../schemas';
import type { AuthDeps } from './deps';
import { fail, isRateLimited, type AuthResult } from './result';
import { sendVerification } from './verification';

// AUTH-F-003, AUTH-F-008, AUTH-F-009, SEC-S-018: email sign-in as a server action, 5 tries per
// 10 minutes per IP address and email (the 6th gets AUTH-105). An unverified email gets
// AUTH-102 and a new link. A suspended account is signed out again with AUTH-109.

const ROUTE = '/sign-in';

export async function signIn(input: unknown, deps: AuthDeps): Promise<AuthResult> {
  const parsed = signInSchema.safeParse(input);
  // A malformed email or an empty password: the same answer as a wrong one.
  if (!parsed.success) return fail('AUTH-101', { fields: ['email', 'password'] });
  const { email, password, next } = parsed.data;

  if (!(await deps.limiter.allow('signIn', deps.ip ?? 'unknown', email))) return fail('AUTH-105');

  const { data, error } = await deps.supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === 'invalid_credentials')
      return fail('AUTH-101', { fields: ['email', 'password'] });
    if (error.code === 'email_not_confirmed') {
      // "We've sent a new link": within the resend limits, whatever they answer.
      await sendVerification(email, deps);
      return fail('AUTH-102');
    }
    if (isRateLimited(error.code)) return fail('AUTH-105');
    deps.report(error, 'SYS-500');
    return fail('SYS-500');
  }

  const { data: profile, error: profileError } = await deps.supabase
    .from('profiles')
    .select('suspended_until, age_confirmed_at, onboarded_at')
    .eq('id', data.user.id)
    .maybeSingle();
  if (profileError) {
    // Without the profile the suspension can't be checked, so the sign-in doesn't stand.
    await deps.supabase.auth.signOut({ scope: 'local' });
    deps.report(profileError, 'SYS-500');
    return fail('SYS-500');
  }
  const until = profile?.suspended_until;
  if (until && Date.parse(until) > deps.clock.now().getTime()) {
    await deps.supabase.auth.signOut({ scope: 'local' });
    deps.warn(ROUTE, 'suspended');
    // Written out here: the forms are at the limit of their size (PERF-N-003).
    return fail('AUTH-109', { until: formatDate(new Date(until)) });
  }

  // 4.3: `next` only when it's a path on this site, and /welcome or /onboarding first when those
  // come first, as the proxy would send them (landingFor says why the action decides). A password
  // sign-in is never aal2, so the console stays a 404 whatever the roles.
  const viewer = viewerOf(profile, { staff: false, mfa: false });
  return { ok: true, redirectTo: landingFor(safeNextPath(next) ?? '/app', viewer) };
}
