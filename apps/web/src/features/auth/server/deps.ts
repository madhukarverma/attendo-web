import 'server-only';
import { systemClock, type Clock } from '@attendo/core';
import type { Database } from '@attendo/db';
import type { SupabaseClient } from '@supabase/supabase-js';
import { cookies, headers } from 'next/headers';
import { logger } from '../../../lib/logger';
import { publicEnv } from '../../../lib/public-env';
import { reportError } from '../../../lib/sentry/report';
import { isLocalHost } from '../../../lib/supabase/cookies';
import { createSupabaseServerClient } from '../../../lib/supabase/server';
import type { BreachChecker } from '../../../server/pwned-passwords';
import type { RateLimiter } from '../../../server/rate-limit';
import { clientIp, siteOrigin } from '../../../server/request-info';
import { pwnedPasswords, rateLimiter, turnstile } from '../../../server/services';
import type { TurnstileVerifier } from '../../../server/turnstile';
import { SIGN_UP_MARK, signUpMarkOptions } from './sign-up-mark';

/** Everything an auth action talks to, so tests can pass fakes (14.1). */
export interface AuthDeps {
  /** The server client acting as the visitor (SEC-S-004: Supabase checks who they are). */
  supabase: SupabaseClient<Database>;
  limiter: RateLimiter;
  turnstile: TurnstileVerifier;
  breaches: BreachChecker;
  ip: string | null;
  /** The site's origin, for the links in auth emails. */
  origin: string;
  clock: Clock;
  /** Keeps the mark of this browser's sign-up, for its confirm link (sign-up-mark.ts). */
  keepSignUpMark(mark: string): void;
  /** A warning with a code only (OPS-N-002): never an email or any other input. */
  warn(route: string, code: string): void;
  /** A caught error that ends the request, with its code (SEC-S-024 scrubs it). */
  report(error: unknown, code: string): void;
}

export async function authDeps(): Promise<AuthDeps> {
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  return {
    supabase: await createSupabaseServerClient(),
    limiter: rateLimiter(),
    turnstile: turnstile(),
    breaches: pwnedPasswords(),
    ip: clientIp(headerList),
    origin: siteOrigin(headerList, publicEnv.NEXT_PUBLIC_SITE_URL),
    clock: systemClock,
    keepSignUpMark(mark) {
      const secure = !isLocalHost(headerList.get('host'));
      cookieStore.set(SIGN_UP_MARK, mark, signUpMarkOptions(secure));
    },
    warn(route, code) {
      logger.warn({ route, code });
    },
    report: reportError,
  };
}
