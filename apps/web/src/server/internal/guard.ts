import 'server-only';
import { createHash, timingSafeEqual } from 'node:crypto';

// SEC-S-005: /api/internal/* needs the `x-cron-secret` header, 32 or more bytes, compared in
// constant time. With no secret configured (or a short one) every call is refused: fail closed.

export const CRON_SECRET_HEADER = 'x-cron-secret';
export const MIN_SECRET_BYTES = 32;

export type GuardVerdict = 'ok' | 'unauthorized' | 'misconfigured';

/** Hashing first gives both sides the same length, so the comparison leaks neither length nor content. */
function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

function longEnough(value: string): boolean {
  return Buffer.byteLength(value, 'utf8') >= MIN_SECRET_BYTES;
}

export function checkCronSecret(
  provided: string | null,
  expected: string | undefined,
): GuardVerdict {
  if (expected === undefined || !longEnough(expected)) return 'misconfigured';
  if (provided === null || !longEnough(provided)) return 'unauthorized';
  return timingSafeEqual(digest(provided), digest(expected)) ? 'ok' : 'unauthorized';
}
