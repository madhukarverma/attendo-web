import { systemClock } from '@attendo/core';
import { serverEnv } from '../../../lib/env';
import { NO_STORE } from '../../../lib/errors';
import { appVersion, checkHealth } from '../../../server/health';
import { pingDatabase } from '../../../server/health-db';

// OPS-N-003, spec 4.3: public, no data. Never cached, so each call reaches the database.
export async function GET(): Promise<Response> {
  const { status, body } = await checkHealth({
    pingDb: pingDatabase,
    clock: systemClock,
    version: appVersion(serverEnv.VERCEL_GIT_COMMIT_SHA),
  });
  return Response.json(body, { status, headers: NO_STORE });
}
