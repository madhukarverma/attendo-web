import 'server-only';
import { performance } from 'node:perf_hooks';
import { systemClock, type Clock } from '@attendo/core';
import { serverEnv } from '../../lib/env';
import { errorResponse, NO_STORE } from '../../lib/errors';
import { logger as defaultLogger, type Logger } from '../../lib/logger';
import { reportError } from '../../lib/sentry/report';
import { CRON_SECRET_HEADER, checkCronSecret } from './guard';

// The wrapper every /api/internal/* route uses (spec 4.3, SEC-S-005): POST only (the route
// exports nothing else, so other methods get 405), the cron secret, one log line per run with
// counts only, and a generic body when the job throws (SEC-S-025). pg_cron calls these with the
// secret and no cookies, so the Origin check of SEC-S-010 doesn't apply (.claude/rules/internal-jobs.md).

export type JobName = 'tick' | 'daily' | 'weekly';

interface JobContext {
  clock: Clock;
}

interface JobResult {
  counts: Record<string, number>;
}

export type Job = (context: JobContext) => Promise<JobResult>;

export interface JobDeps {
  secret: () => string | undefined;
  logger: Logger;
  clock: Clock;
  /** Sends a caught error to Sentry, scrubbed, with its code as a tag (OPS-N-001). */
  report: (error: unknown, code: string) => void;
}

const defaultDeps: JobDeps = {
  secret: () => serverEnv.CRON_SECRET,
  logger: defaultLogger,
  clock: systemClock,
  report: reportError,
};

export function internalJob(name: JobName, job: Job, deps: JobDeps = defaultDeps) {
  const route = `/api/internal/${name}`;
  return async function POST(request: Request): Promise<Response> {
    const verdict = checkCronSecret(request.headers.get(CRON_SECRET_HEADER), deps.secret());
    if (verdict !== 'ok') {
      // Same answer either way, so a caller can't tell whether a secret is set. A warning, not an
      // error: anyone can call this URL, and errors page the Owner through Sentry.
      deps.logger.warn({
        route,
        code: verdict === 'misconfigured' ? 'cron_secret_unset' : 'unauthorized',
      });
      return new Response(null, { status: 401, headers: NO_STORE });
    }

    const started = performance.now();
    try {
      const { counts } = await job({ clock: deps.clock });
      deps.logger.info({ route, code: 'ok', durationMs: performance.now() - started, counts });
      return Response.json({ ok: true, job: name, counts }, { headers: NO_STORE });
    } catch (error) {
      // The thrown error can carry personal data, so only the code is logged; Sentry gets the
      // error itself, through the scrubber (SEC-S-024).
      deps.logger.error({ route, code: 'SYS-900', durationMs: performance.now() - started });
      deps.report(error, 'SYS-900');
      return errorResponse('SYS-900', 500);
    }
  };
}

/** Placeholder until the job's stage builds it: does nothing and reports no counts. */
export const placeholderJob: Job = () => Promise.resolve({ counts: {} });
