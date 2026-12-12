import 'server-only';
import { createHash } from 'node:crypto';

// Decision D1 (AUTH-F-001): the leaked-password check, against Have I Been Pwned's free range
// API. Only the first 5 hex characters of the password's SHA-1 leave the server (k-anonymity),
// with padding so the answer's size says nothing either. The URL is fixed (SEC-S-013). When the
// API doesn't answer within 2 seconds, the password is allowed and the caller logs a counter.

const RANGE_URL = 'https://api.pwnedpasswords.com/range/';
export const PWNED_TIMEOUT_MS = 2_000;

export interface BreachChecker {
  /** True when the password is in a known breach, false when not, null when unknown. */
  isBreached(password: string): Promise<boolean | null>;
}

export function createPwnedPasswordsChecker(fetchImpl: typeof fetch = fetch): BreachChecker {
  return {
    async isBreached(password) {
      const hash = createHash('sha1').update(password, 'utf8').digest('hex').toUpperCase();
      const prefix = hash.slice(0, 5);
      const suffix = hash.slice(5);
      try {
        const response = await fetchImpl(`${RANGE_URL}${prefix}`, {
          headers: { 'Add-Padding': 'true' },
          signal: AbortSignal.timeout(PWNED_TIMEOUT_MS),
        });
        if (!response.ok) return null;
        for (const line of (await response.text()).split('\n')) {
          const [candidate = '', count = '0'] = line.trim().split(':');
          // Padding lines carry a count of 0.
          if (candidate === suffix) return Number(count) > 0;
        }
        return false;
      } catch {
        return null;
      }
    },
  };
}
