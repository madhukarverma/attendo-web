import { inTime, isLate } from './in-time';
import { reportLazily } from './sentry/report-lazily';

/** Waits for `work`, but no longer than `ms`, and goes on either way: only a failure is reported. */
export async function tryInTime(work: Promise<unknown>, ms: number): Promise<void> {
  try {
    await inTime(work, ms);
  } catch (error) {
    if (!isLate(error)) reportLazily(error);
  }
}
