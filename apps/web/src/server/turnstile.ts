import 'server-only';
import { z } from 'zod';

// AUTH-F-002 and AUTH-F-004: Cloudflare Turnstile, checked on the server before sign-up and a
// password reset. Anything but a clear pass fails closed with AUTH-108: no token, a refused one,
// or Cloudflare not answering within 5 seconds. The URL is fixed (no SSRF surface, SEC-S-013).

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
export const TURNSTILE_TIMEOUT_MS = 5_000;
/** Turnstile tokens are at most 2048 characters. */
export const TURNSTILE_TOKEN_MAX = 2_048;

const answerSchema = z.object({ success: z.boolean() });

export interface TurnstileVerifier {
  /** True only when Cloudflare says the token passed. */
  verify(token: string, ip: string | null): Promise<boolean>;
}

export function createTurnstileVerifier(
  secret: string,
  fetchImpl: typeof fetch = fetch,
): TurnstileVerifier {
  return {
    async verify(token, ip) {
      if (token === '' || token.length > TURNSTILE_TOKEN_MAX) return false;
      const body = new URLSearchParams({ secret, response: token });
      if (ip) body.set('remoteip', ip);
      try {
        const response = await fetchImpl(VERIFY_URL, {
          method: 'POST',
          body,
          signal: AbortSignal.timeout(TURNSTILE_TIMEOUT_MS),
        });
        if (!response.ok) return false;
        const answer = answerSchema.safeParse(await response.json());
        return answer.success && answer.data.success;
      } catch {
        return false;
      }
    },
  };
}
