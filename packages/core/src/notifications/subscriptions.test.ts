import { describe, expect, test } from 'vitest';
import {
  PRUNE_AFTER_GONE,
  applyPushResult,
  clampUserAgent,
  isAllowedPushEndpoint,
  pushSubscriptionInputSchema,
  type SubscriptionHealth,
} from './subscriptions';

describe('push endpoint allow-list (SEC-S-013)', () => {
  test('SEC-S-013 accepts the four push services', () => {
    for (const endpoint of [
      'https://fcm.googleapis.com/fcm/send/dQw4w9WgXcQ:APA91bH',
      'https://updates.push.services.mozilla.com/wpush/v2/gAAAAABk',
      'https://web.push.apple.com/QGuQyavXutnMHC',
      'https://wns2-pn1p.notify.windows.com/w/?token=BQYAAAB',
      'https://FCM.GOOGLEAPIS.COM/fcm/send/abc',
    ]) {
      expect(isAllowedPushEndpoint(endpoint), endpoint).toBe(true);
    }
  });

  test('SEC-S-013 refuses everything else', () => {
    for (const endpoint of [
      'http://fcm.googleapis.com/fcm/send/abc',
      'https://fcm.googleapis.com.evil.example/fcm/send/abc',
      'https://evil.example/fcm.googleapis.com/',
      'https://user@fcm.googleapis.com/fcm/send/abc',
      'https://fcm.googleapis.com:8443/fcm/send/abc',
      'https://fcm.googleapis.com./fcm/send/abc',
      'https://fcm.googleapis.com',
      'https://fcm.googleapis.com/fcm/send/a b',
      'https://127.0.0.1/push',
      'https://[::1]/push',
      'https://notify.windows.com/w/',
      'https://a.b.notify.windows.com/w/',
      'https://evilnotify.windows.com/w/',
      'https://-bad.notify.windows.com/w/',
      'javascript:alert(1)',
      '',
      `https://fcm.googleapis.com/${'a'.repeat(2048)}`,
    ]) {
      expect(isAllowedPushEndpoint(endpoint), endpoint).toBe(false);
    }
  });
});

const KEYS = { p256dh: `B${'a'.repeat(86)}`, auth: 'c'.repeat(22) };
const ENDPOINT = 'https://fcm.googleapis.com/fcm/send/abc';

describe('subscription input (NTF-F-002, SEC-S-007)', () => {
  test('NTF-F-002 accepts PushSubscription.toJSON()', () => {
    for (const input of [
      { endpoint: ENDPOINT, keys: KEYS },
      { endpoint: ENDPOINT, expirationTime: null, keys: KEYS },
      { endpoint: ENDPOINT, keys: { p256dh: `${KEYS.p256dh}=`, auth: `${KEYS.auth}==` } },
    ]) {
      expect(pushSubscriptionInputSchema.safeParse(input).success).toBe(true);
    }
  });

  test('SEC-S-007 refuses unknown keys, bad keys and endpoints off the allow-list', () => {
    const endpointResult = pushSubscriptionInputSchema.safeParse({
      endpoint: 'https://evil.example/push',
      keys: KEYS,
    });
    expect(endpointResult.error?.issues[0]?.message).toBe('endpoint_not_allowed');
    for (const input of [
      { endpoint: ENDPOINT, keys: KEYS, userId: 'someone-else' },
      { endpoint: ENDPOINT, keys: { ...KEYS, extra: 'x' } },
      { endpoint: ENDPOINT, keys: { ...KEYS, p256dh: 'short' } },
      { endpoint: ENDPOINT, keys: { ...KEYS, auth: 'c'.repeat(21) } },
      { endpoint: ENDPOINT, keys: { ...KEYS, auth: `${'c'.repeat(21)}+` } },
      { endpoint: ENDPOINT },
    ]) {
      expect(pushSubscriptionInputSchema.safeParse(input).success).toBe(false);
    }
  });

  test('6.5 the user agent is kept to 200 characters', () => {
    expect(clampUserAgent('x'.repeat(250))).toHaveLength(200);
    expect(clampUserAgent('  Mozilla/5.0  ')).toBe('Mozilla/5.0');
    expect(clampUserAgent('   ')).toBeNull();
    expect(clampUserAgent(null)).toBeNull();
    expect(clampUserAgent(undefined)).toBeNull();
  });
});

describe('send results (6.5, plan D5)', () => {
  const now = new Date('2026-09-15T03:30:00Z');
  const fresh: SubscriptionHealth = { failureCount: 0, lastSuccessAt: null };

  test('NTF-F-004 a success resets the failure count and records the time', () => {
    for (const statusCode of [200, 201, 202]) {
      expect(
        applyPushResult({ failureCount: 2, lastSuccessAt: null }, { statusCode }, now),
      ).toEqual({
        action: 'keep',
        failureCount: 0,
        lastSuccessAt: now,
      });
    }
  });

  test('NTF-F-004 three consecutive 404 or 410 answers delete the subscription', () => {
    expect(PRUNE_AFTER_GONE).toBe(3);
    let health = fresh;
    const actions: string[] = [];
    for (const statusCode of [410, 404, 410]) {
      const result = applyPushResult(health, { statusCode }, now);
      actions.push(result.action);
      health = result;
    }
    expect(actions).toEqual(['keep', 'keep', 'delete']);
  });

  test('NTF-F-004 a success between failures starts the count again', () => {
    let health = applyPushResult(fresh, { statusCode: 410 }, now);
    health = applyPushResult(health, { statusCode: 410 }, now);
    health = applyPushResult(health, { statusCode: 201 }, now);
    expect(applyPushResult(health, { statusCode: 410 }, now)).toMatchObject({
      action: 'keep',
      failureCount: 1,
    });
  });

  test('plan D5 rate limits, server errors and timeouts change nothing', () => {
    const health = { failureCount: 2, lastSuccessAt: now };
    for (const statusCode of [400, 413, 429, 500, 503, null]) {
      expect(applyPushResult(health, { statusCode }, now)).toEqual({ action: 'keep', ...health });
    }
  });
});
