import 'server-only';
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { serverEnv } from '../lib/env';
import { logger } from '../lib/logger';
import { createPwnedPasswordsChecker, type BreachChecker } from './pwned-passwords';
import { createRateLimiter, RATE_LIMITS, type RateLimiter, type RateLimitName } from './rate-limit';
import { createTurnstileVerifier, type TurnstileVerifier } from './turnstile';

// The shared server services, built from the environment once per server instance: the Upstash
// database and the rate limiter on it (SEC-S-018), the Turnstile verifier and the leaked-password
// check (D1). Their logic lives, and is tested, in rate-limit.ts, health-redis.ts, turnstile.ts
// and pwned-passwords.ts.

let store: Redis | undefined;
let limiter: RateLimiter | undefined;
let verifier: TurnstileVerifier | undefined;
let breaches: BreachChecker | undefined;

/** The Upstash database behind the rate limits. */
export function redis(): Redis {
  store ??= new Redis({
    url: serverEnv.UPSTASH_REDIS_REST_URL,
    token: serverEnv.UPSTASH_REDIS_REST_TOKEN,
  });
  return store;
}

export function rateLimiter(): RateLimiter {
  if (limiter) return limiter;
  const windows = new Map<RateLimitName, Ratelimit>();
  limiter = createRateLimiter(
    (name) => {
      let window = windows.get(name);
      if (!window) {
        const { tokens, window: duration } = RATE_LIMITS[name];
        window = new Ratelimit({
          redis: redis(),
          limiter: Ratelimit.slidingWindow(tokens, duration),
          // Staging and production share one Upstash database with their own key prefixes.
          prefix: `attendo:${serverEnv.VERCEL_ENV ?? 'development'}:${name}`,
          // After a second without an answer the request goes ahead (fail open, rate-limit.ts).
          timeout: 1_000,
          analytics: false,
        });
        windows.set(name, window);
      }
      return window;
    },
    (name) => {
      // Log counts are snake_case words (OPS-N-002): signIn is counted as sign_in.
      const counted = name.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
      logger.warn({
        route: 'rate-limit',
        code: 'rate_limit_unavailable',
        counts: { [counted]: 1 },
      });
    },
    // The HMAC secret for the stored keys. Turnstile's secret is server-only and Upstash never
    // sees it; rotating it only starts every window afresh.
    serverEnv.TURNSTILE_SECRET_KEY,
  );
  return limiter;
}

export function turnstile(): TurnstileVerifier {
  verifier ??= createTurnstileVerifier(serverEnv.TURNSTILE_SECRET_KEY);
  return verifier;
}

export function pwnedPasswords(): BreachChecker {
  breaches ??= createPwnedPasswordsChecker();
  return breaches;
}
