import type { PlatformRole } from './platform';

/**
 * Who gets into `/console` (SEC-S-005, SEC-S-006): a platform role, TOTP multi-factor
 * authentication at level aal2, and activity within the last 12 hours.
 */
export const STAFF_IDLE_LIMIT_MS = 12 * 60 * 60 * 1000;

/** Supabase's authenticator assurance levels (`mfa.getAuthenticatorAssuranceLevel`). */
export type AssuranceLevel = 'aal1' | 'aal2';

export type ConsoleGate =
  /** No platform role: the console doesn't exist for them (404). */
  | 'no_access'
  /** Signed out after 12 hours without activity. */
  | 'session_expired'
  /** No verified TOTP factor yet: enrol one first. */
  | 'enrol_mfa'
  /** A factor exists but this session hasn't used it: CON-952. */
  | 'verify_mfa'
  | 'ok';

export function consoleGate(facts: {
  roles: readonly PlatformRole[];
  currentLevel: AssuranceLevel | null;
  nextLevel: AssuranceLevel | null;
  /** When this session was last active (ISO timestamp). */
  lastActiveAt: string;
  now: Date;
}): ConsoleGate {
  if (facts.roles.length === 0) return 'no_access';
  if (facts.now.getTime() - Date.parse(facts.lastActiveAt) > STAFF_IDLE_LIMIT_MS) {
    return 'session_expired';
  }
  if (facts.nextLevel !== 'aal2') return 'enrol_mfa';
  if (facts.currentLevel !== 'aal2') return 'verify_mfa';
  return 'ok';
}
