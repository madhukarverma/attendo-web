import 'server-only';
import { internalJob, placeholderJob } from '../../../../server/internal/job';

// The daily job at 03:00 IST (spec 4.3): account purges, group archiving, retention clean-ups.
// Each arrives with its stage; until then a guarded placeholder.
export const runtime = 'nodejs';

export const POST = internalJob('daily', placeholderJob);
