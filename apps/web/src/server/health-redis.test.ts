import { fixedClock, type Clock } from '@attendo/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

// OPS-N-007 for Upstash: /api/health pings the rate limits' database, which keeps the free
// database in use; a failure or a slow answer only logs a warning and never holds the health
// answer up for more than a second. At most one PING an hour, so a flood of health checks can't
// spend the free quota the rate limits need (SEC-S-018).

const log = vi.hoisted(() => ({ warn: vi.fn() }));
vi.mock('../lib/logger', () => ({ logger: log }));

const { PING_EVERY_MS, rateLimitStorePing } = await import('./health-redis');

const clock = fixedClock('2026-12-17T07:00:00Z');

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('OPS-N-007 the Upstash ping in /api/health', () => {
  it('OPS-N-007 sends one PING, logs nothing and leaves no timer when Upstash answers', async () => {
    vi.useFakeTimers();
    const ping = vi.fn(() => Promise.resolve('PONG'));
    await rateLimitStorePing(() => ({ ping }), clock)();
    expect(ping).toHaveBeenCalledTimes(1);
    expect(log.warn).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('OPS-N-007 logs a warning, without the error, when Upstash fails or the client throws', async () => {
    await rateLimitStorePing(
      () => ({ ping: () => Promise.reject(new Error('fetch failed')) }),
      clock,
    )();
    await rateLimitStorePing(() => {
      throw new Error('UPSTASH_REDIS_REST_URL is missing');
    }, clock)();
    expect(log.warn).toHaveBeenCalledTimes(2);
    expect(log.warn).toHaveBeenCalledWith({
      route: '/api/health',
      code: 'rate_limit_store_unavailable',
    });
  });

  it('OPS-N-007 waits a full second for an answer, then stops waiting', async () => {
    vi.useFakeTimers();
    const done = rateLimitStorePing(
      () => ({ ping: () => new Promise<string>(() => undefined) }),
      clock,
    )();
    await vi.advanceTimersByTimeAsync(999);
    expect(log.warn).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await done;
    expect(log.warn).toHaveBeenCalledTimes(1);
  });

  it('OPS-N-007 SEC-S-018 sends at most one PING an hour, however often the route is called', async () => {
    let now = clock.now().getTime();
    const moving: Clock = { now: () => new Date(now) };
    const ping = vi.fn(() => Promise.resolve('PONG'));
    const pingStore = rateLimitStorePing(() => ({ ping }), moving);
    for (let call = 0; call < 50; call += 1) await pingStore();
    expect(ping).toHaveBeenCalledTimes(1);
    now += PING_EVERY_MS - 1;
    await pingStore();
    expect(ping).toHaveBeenCalledTimes(1);
    now += 1;
    await pingStore();
    expect(ping).toHaveBeenCalledTimes(2);
  });
});
