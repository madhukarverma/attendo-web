import { systemClock } from '@attendo/core';
import { serverEnv } from '../../../lib/env';
import { NO_STORE } from '../../../lib/errors';
import { appVersion, checkHealth } from '../../../server/health';
import { pingDatabase } from '../../../server/health-db';
import { rateLimitStorePing } from '../../../server/health-redis';
import { redis } from '../../../server/services';

// OPS-N-003, spec 4.3: public, no data. Never cached, so each call reaches the database, and
// Upstash at most once an hour per server instance (health-redis.ts: it keeps the free database in
// use; the answer leaves it out).
const pingStore = rateLimitStorePing(redis, systemClock);

export async function GET(): Promise<Response> {
  const [{ status, body }] = await Promise.all([
    checkHealth({
      pingDb: pingDatabase,
      clock: systemClock,
      version: appVersion(serverEnv.VERCEL_GIT_COMMIT_SHA),
    }),
    pingStore(),
  ]);
  return Response.json(body, { status, headers: NO_STORE });
}
