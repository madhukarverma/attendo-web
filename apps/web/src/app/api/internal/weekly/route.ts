import 'server-only';
import { internalJob, placeholderJob } from '../../../../server/internal/job';

// The weekly job, Monday 06:00 IST (spec 4.3, OPS-N-006): records free-tier usage. Built with the
// console's System page; until then a guarded placeholder.
export const runtime = 'nodejs';

export const POST = internalJob('weekly', placeholderJob);
