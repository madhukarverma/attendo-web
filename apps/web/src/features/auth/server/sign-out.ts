import 'server-only';
import type { AuthDeps } from './deps';
import { fail, type AuthResult } from './result';

// AUTH-F-006 and SEC-S-015: sign out on this device, or everywhere (Settings › Account). The
// browser first runs the sync engine's final push and clears its data (4.4.9, packages/sync),
// and afterwards loads /sign-in itself, a full page load that leaves nothing of the user in
// memory; so these answer without a redirect.

export async function signOut(deps: AuthDeps): Promise<AuthResult> {
  const { error } = await deps.supabase.auth.signOut({ scope: 'local' });
  // The cookies are cleared either way; a failure only means the server forgets the session
  // when its refresh token expires.
  if (error) deps.report(error, 'SYS-500');
  return { ok: true };
}

/** Ends every session of the user, this one included (refresh tokens revoked). */
export async function signOutEverywhere(deps: AuthDeps): Promise<AuthResult> {
  const { error } = await deps.supabase.auth.signOut({ scope: 'global' });
  if (error) {
    deps.report(error, 'SYS-500');
    return fail('SYS-500');
  }
  return { ok: true };
}
