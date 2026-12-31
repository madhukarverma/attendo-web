import { inTime, isLate } from './in-time';
import { reportLazily } from './sentry/report-lazily';

/**
 * What `work` gives, or undefined once it has taken `ms` or failed, for a caller that goes on either
 * way: only a failure is reported.
 */
export async function tryInTime<T>(work: Promise<T>, ms: number): Promise<T | undefined> {
  try {
    return await inTime(work, ms);
  } catch (error) {
    if (!isLate(error)) reportLazily(error);
    return undefined;
  }
}
