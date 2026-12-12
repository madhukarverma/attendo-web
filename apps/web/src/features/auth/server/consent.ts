import 'server-only';
import { TERMS_VERSION } from '../../../lib/legal';
import { consentSchema } from '../schemas';
import type { AuthDeps } from './deps';
import { fail, invalidInput, type AuthResult } from './result';

// AUTH-F-002 and PRV-P-002: /welcome ("Before you start") for Google sign-ups. The name, the 18+
// confirmation and the terms version go through the record_consent RPC, which checks the
// caller (SEC-S-004) and records consent only once.

export async function recordConsent(input: unknown, deps: AuthDeps): Promise<AuthResult> {
  const parsed = consentSchema.safeParse(input);
  if (!parsed.success) return invalidInput(parsed.error);

  const { error } = await deps.supabase.rpc('record_consent', {
    p_display_name: parsed.data.displayName,
    p_terms_version: TERMS_VERSION,
  });
  if (error) {
    // 55000: already given (a second tab, a double tap). Nothing to do but move on.
    if (error.code === '55000') return { ok: true, redirectTo: '/onboarding' };
    if (error.code === '42501') return { ok: true, redirectTo: '/sign-in' };
    if (error.code === '22023') return fail('SYS-900', { fields: ['displayName'] });
    deps.report(error, 'SYS-500');
    return fail('SYS-500');
  }
  return { ok: true, redirectTo: '/onboarding' };
}
