import 'server-only';
import { internalJob, placeholderJob } from '../../../../server/internal/job';

// The minute job (spec 4.3, NTF-F-004): sends due notifications. Built in Stage 5; until then a
// guarded placeholder. pg_cron calls it every minute with `x-cron-secret`.
export const runtime = 'nodejs';
export const maxDuration = 60;

export const POST = internalJob('tick', placeholderJob);
