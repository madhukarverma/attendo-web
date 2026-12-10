// DATA-F-003: deleting an account. The RPC `request_account_deletion` (Stage 8 TG6) enforces the
// same rules in SQL; these let the screen guide the person before they call it, and give the
// banner its date.

import { localDate, nextDailyTime, type DailyTime } from './time';

export const ACCOUNT_DELETION = {
  /** The daily job hard-deletes the account once this many days have passed. */
  graceDays: 7,
  /** The person must have signed in within this many seconds. */
  reauthWindowSeconds: 5 * 60,
  /** Typed to confirm, exactly as shown. */
  confirmPhrase: 'DELETE',
} as const;

/** The daily job (spec 4.3): 03:00 IST every day. It's one job for every institution. */
export const DAILY_JOB: DailyTime = { hour: 3, minute: 0, timeZone: 'Asia/Kolkata' };

/** Clocks on phones drift; a sign-in up to a minute "in the future" still counts. */
const CLOCK_SKEW_MS = 60_000;

const MS_PER_DAY = 86_400_000;

/** True when the person typed DELETE (spaces around it are forgiven, case isn't). */
export function isDeleteConfirmation(typed: string): boolean {
  return typed.trim() === ACCOUNT_DELETION.confirmPhrase;
}

/** One entry of the `amr` claim in a Supabase access token: how and when the person signed in. */
export interface AuthMethodReference {
  method: string;
  /** Seconds since the Unix epoch. */
  timestamp: number;
}

/**
 * True when the latest sign-in in the token's `amr` claim is within the last 5 minutes. A token
 * refresh doesn't add an entry, so an old session has to sign in again.
 */
export function isRecentlyAuthenticated(amr: readonly AuthMethodReference[], now: Date): boolean {
  const latest = Math.max(...amr.map((entry) => entry.timestamp * 1000));
  const age = now.getTime() - latest;
  return age <= ACCOUNT_DELETION.reauthWindowSeconds * 1000 && age >= -CLOCK_SKEW_MS;
}

/** When the 7 days are up. The account still exists until the next daily run after this. */
export function deletionDueAt(requestedAt: Date): Date {
  return new Date(requestedAt.getTime() + ACCOUNT_DELETION.graceDays * MS_PER_DAY);
}

/** The daily job's rule: `deletion_requested_at <= now() - interval '7 days'`. */
export function isDeletionDue(requestedAt: Date, now: Date): boolean {
  return now.getTime() >= deletionDueAt(requestedAt).getTime();
}

/**
 * For the banner "Your account is scheduled for deletion on {date}": the daily run that will
 * delete the account, and its date in the person's institution time zone.
 */
export function scheduledDeletion(
  requestedAt: Date,
  timeZone: string,
): { runsAt: Date; localDate: string } {
  const runsAt = nextDailyTime(deletionDueAt(requestedAt), DAILY_JOB);
  return { runsAt, localDate: localDate(runsAt, timeZone) };
}
