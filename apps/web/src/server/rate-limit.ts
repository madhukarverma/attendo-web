import 'server-only';
import { createHmac } from 'node:crypto';
import type { Duration } from '@upstash/ratelimit';

// SEC-S-018: the limits on requests that pass through Next.js, as Upstash sliding windows.
// AUTH-F-003 adds the resend limits of 1 a minute and 5 a day. Over a limit the sign-in screen
// shows AUTH-105 and the others SYS-429. Supabase's own auth limits stay on behind these.

export const RATE_LIMITS = {
  /** Per IP address and email. */
  signIn: { tokens: 5, window: '10 m' },
  /** Per IP address: a class on one Wi-Fi network shares it (ADR-0034). */
  signUp: { tokens: 60, window: '1 h' },
  /** Per email: each sign-up sends the verification email. */
  signUpEmail: { tokens: 3, window: '1 h' },
  /** Per email. */
  passwordReset: { tokens: 3, window: '1 h' },
  /** Per email: SEC-S-018's 3 an hour, plus AUTH-F-003's 1 a minute and 5 a day. */
  resend: { tokens: 3, window: '1 h' },
  resendMinute: { tokens: 1, window: '60 s' },
  resendDay: { tokens: 5, window: '1 d' },
} as const satisfies Record<string, { tokens: number; window: Duration }>;

export type RateLimitName = keyof typeof RATE_LIMITS;

/** What the auth actions need from a limiter, so tests can pass one that keeps time itself. */
export interface RateLimiter {
  /** True when the request may go ahead, and counts it. */
  allow(name: RateLimitName, ...parts: string[]): Promise<boolean>;
}

/**
 * The key Upstash stores: an HMAC-SHA-256 of the parts (an IP address, an email) with a server
 * secret, never the parts themselves, so no personal data leaves for Upstash (PRV-P-006,
 * SEC-S-024). A plain hash of an IPv4 address or a roll-number email could be reversed by trying
 * every value; without the secret it can't.
 */
export function limitKey(parts: readonly string[], secret: string): string {
  return createHmac('sha256', secret)
    .update(['rate-limit', ...parts].join('\n'), 'utf8')
    .digest('hex')
    .slice(0, 32);
}

/** The part of an Upstash `Ratelimit` used here. */
export interface WindowLimiter {
  limit(key: string): Promise<{ success: boolean; reason?: string }>;
}

/**
 * When Upstash can't be reached or doesn't answer within a second, the request goes ahead (fail
 * open), a warning is logged, and Supabase's own limits still apply. Failing closed would lock
 * every student out of signing in while Upstash is down.
 */
export function createRateLimiter(
  windowFor: (name: RateLimitName) => WindowLimiter,
  onUnavailable: (name: RateLimitName) => void,
  keySecret: string,
): RateLimiter {
  return {
    async allow(name, ...parts) {
      try {
        const { success, reason } = await windowFor(name).limit(limitKey(parts, keySecret));
        if (reason === 'timeout') onUnavailable(name);
        return success;
      } catch {
        onUnavailable(name);
        return true;
      }
    },
  };
}
