// No server-only marker: it holds no secret, and index.ts exports it next to the schemas the
// browser forms import.
import type { EmailOtpType, SupabaseClient } from '@supabase/supabase-js';
import type { NextRequest } from 'next/server';
import { safeNextPath } from '../../../lib/security/safe-next';
import { hasLastPassword, SIGN_UP_MARK } from './sign-up-mark';

// /auth/callback (AUTH-F-003, AUTH-F-004, AUTH-F-009): where Google sign-in and the links in
// auth emails come back. It turns the code (or an email link's token hash) into a session and
// says where to go next: the safe `next` (4.3), else /reset-password after a recovery link,
// else /app (the proxy sends new students on to /welcome or /onboarding). A confirmed address
// that signed up more than once chooses its password first (sign-up-mark.ts). Failures go back
// to sign-in with a code: AUTH-106 cancelled or AUTH-107 failed for Google, AUTH-103 for a link
// that expired or was already used (SEC-S-014).

/** Google sign-in passes `flow=google` in its redirectTo, so its failures get Google's codes. */
export const GOOGLE_FLOW = 'google';

const EMAIL_LINK_TYPES: readonly EmailOtpType[] = ['signup', 'email', 'recovery', 'email_change'];

function isEmailLinkType(value: string | null): value is EmailOtpType {
  return value !== null && (EMAIL_LINK_TYPES as readonly string[]).includes(value);
}

function failed(code: 'AUTH-103' | 'AUTH-106' | 'AUTH-107'): string {
  return `/sign-in?error=${code}`;
}

export async function callbackTarget(
  params: URLSearchParams,
  auth: Pick<SupabaseClient['auth'], 'exchangeCodeForSession' | 'verifyOtp'>,
  cookies: Pick<NextRequest['cookies'], 'get'>,
): Promise<string> {
  const google = params.get('flow') === GOOGLE_FLOW;
  const next = safeNextPath(params.get('next'));

  const providerError = params.get('error');
  if (providerError) {
    if (!google) return failed('AUTH-103');
    return failed(providerError === 'access_denied' ? 'AUTH-106' : 'AUTH-107');
  }

  const tokenHash = params.get('token_hash');
  const type = params.get('type');
  if (tokenHash && isEmailLinkType(type)) {
    const { data, error } = await auth.verifyOtp({ token_hash: tokenHash, type });
    if (error) return failed('AUTH-103');
    const mark = cookies.get(SIGN_UP_MARK)?.value;
    if (type === 'signup' && data.user && !hasLastPassword(data.user, mark)) {
      return '/reset-password?confirmed=1';
    }
    return next ?? (type === 'recovery' ? '/reset-password' : '/app');
  }

  const code = params.get('code');
  if (code) {
    const { error } = await auth.exchangeCodeForSession(code);
    if (error) return failed(google ? 'AUTH-107' : 'AUTH-103');
    return next ?? '/app';
  }

  return '/sign-in';
}
