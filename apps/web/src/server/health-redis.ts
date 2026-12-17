import 'server-only';
import type { Clock } from '@attendo/core';
import { logger } from '../lib/logger';

// The Upstash half of /api/health: a PING to the rate limits' database (SEC-S-018). Like the
// database half, it also keeps a free service in use (OPS-N-007): Upstash deletes a free database
// after about 30 days without a request, and only sign-ins reach it otherwise. Its answer stays
// out of the health body, whose fields OPS-N-003 names, and out of its status: sign-in fails
// open without Upstash (rate-limit.ts). A failure or a second without an answer logs a warning.
// At most one PING an hour from each server instance, so flooding the public route can't spend
// the free command quota the rate limits run on.

const PING_TIMEOUT_MS = 1000;
export const PING_EVERY_MS = 60 * 60 * 1000;

/** What the ping needs from the Upstash client (services.ts builds it). */
interface Pingable {
  ping(): Promise<string>;
}

/** The route's ping, made once per server instance: each call sends a PING if an hour has passed. */
export function rateLimitStorePing(store: () => Pingable, clock: Clock): () => Promise<void> {
  let last: number | undefined;
  return async () => {
    const now = clock.now().getTime();
    if (last !== undefined && now - last < PING_EVERY_MS) return;
    last = now;
    await ping(store);
  };
}

async function ping(store: () => Pingable): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error('timeout'));
    }, PING_TIMEOUT_MS);
  });
  try {
    await Promise.race([store().ping(), timeout]);
  } catch {
    logger.warn({ route: '/api/health', code: 'rate_limit_store_unavailable' });
  } finally {
    clearTimeout(timer);
  }
}
