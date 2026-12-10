// Push subscriptions (NTF-F-002): the endpoint allow-list (SEC-S-013), the input schema
// (SEC-S-007) and what a send result does to a subscription (6.5, plan D5).
import { z } from 'zod';

/** Push services Attendo sends to (SEC-S-013). Any other endpoint is refused when saved. */
export const PUSH_SERVICE_HOSTS = [
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  'web.push.apple.com',
] as const;
/** Windows push hosts are `<region>.notify.windows.com`. */
const WINDOWS_PUSH_SUFFIX = '.notify.windows.com';

const MAX_ENDPOINT_LENGTH = 2048;
const ENDPOINT = /^https:\/\/([^/?#]+)\/[^\s]*$/;
// Letters, digits and hyphens in dot-separated labels: no user info, port, IP literal or trailing dot.
const HOST = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/;

export function isAllowedPushEndpoint(endpoint: string): boolean {
  if (endpoint.length > MAX_ENDPOINT_LENGTH) return false;
  const match = ENDPOINT.exec(endpoint);
  const host = match?.[1]?.toLowerCase();
  if (host === undefined || !HOST.test(host)) return false;
  if ((PUSH_SERVICE_HOSTS as readonly string[]).includes(host)) return true;
  return (
    host.endsWith(WINDOWS_PUSH_SUFFIX) && !host.slice(0, -WINDOWS_PUSH_SUFFIX.length).includes('.')
  );
}

/** `PushSubscription.toJSON()` from the browser, as the save action receives it. */
export const pushSubscriptionInputSchema = z.strictObject({
  endpoint: z.string().refine(isAllowedPushEndpoint, { error: 'endpoint_not_allowed' }),
  expirationTime: z.number().nullable().optional(),
  keys: z.strictObject({
    // A 65-byte P-256 public key and a 16-byte secret, base64url.
    p256dh: z.string().regex(/^[A-Za-z0-9_-]{87}=?$/),
    auth: z.string().regex(/^[A-Za-z0-9_-]{22}(?:==)?$/),
  }),
});
export type PushSubscriptionInput = z.infer<typeof pushSubscriptionInputSchema>;

/** `push_subscriptions.user_agent` holds at most 200 characters (6.5). */
export function clampUserAgent(userAgent: string | null | undefined): string | null {
  if (userAgent === null || userAgent === undefined) return null;
  const trimmed = userAgent.trim();
  return trimmed === '' ? null : Array.from(trimmed).slice(0, 200).join('');
}

/** Consecutive "gone" answers (404 or 410) after which the subscription is deleted (6.5). */
export const PRUNE_AFTER_GONE = 3;

export interface SubscriptionHealth {
  failureCount: number;
  lastSuccessAt: Date | null;
}

/** A send's result: an HTTP status from the push service, or null when no answer came. */
export type PushSendResult = { statusCode: number | null };

export function applyPushResult(
  health: SubscriptionHealth,
  result: PushSendResult,
  now: Date,
): SubscriptionHealth & { action: 'keep' | 'delete' } {
  const status = result.statusCode;
  if (status !== null && status >= 200 && status < 300) {
    return { action: 'keep', failureCount: 0, lastSuccessAt: now };
  }
  if (status === 404 || status === 410) {
    const failureCount = health.failureCount + 1;
    return {
      action: failureCount >= PRUNE_AFTER_GONE ? 'delete' : 'keep',
      failureCount,
      lastSuccessAt: health.lastSuccessAt,
    };
  }
  // Plan D5: rate limits, server errors, oversize payloads and timeouts don't count.
  return { action: 'keep', ...health };
}
