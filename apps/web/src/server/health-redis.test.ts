import { afterEach, describe, expect, it, vi } from 'vitest';

// OPS-N-007 for Upstash: /api/health pings the rate limits' database, which keeps the free
// database in use; a failure or a slow answer only logs a warning and never holds the health
// answer up for more than a second.

const log = vi.hoisted(() => ({ warn: vi.fn() }));
vi.mock('../lib/logger', () => ({ logger: log }));

const { pingRateLimitStore } = await import('./health-redis');

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('OPS-N-007 the Upstash ping in /api/health', () => {
  it('OPS-N-007 sends one PING and logs nothing when Upstash answers', async () => {
    const ping = vi.fn(() => Promise.resolve('PONG'));
    await pingRateLimitStore(() => ({ ping }));
    expect(ping).toHaveBeenCalledTimes(1);
    expect(log.warn).not.toHaveBeenCalled();
  });

  it('OPS-N-007 logs a warning, without the error, when Upstash fails or the client throws', async () => {
    await pingRateLimitStore(() => ({ ping: () => Promise.reject(new Error('fetch failed')) }));
    await pingRateLimitStore(() => {
      throw new Error('UPSTASH_REDIS_REST_URL is missing');
    });
    expect(log.warn).toHaveBeenCalledTimes(2);
    expect(log.warn).toHaveBeenCalledWith({
      route: '/api/health',
      code: 'rate_limit_store_unavailable',
    });
  });

  it('OPS-N-007 stops waiting after a second', async () => {
    vi.useFakeTimers();
    const done = pingRateLimitStore(() => ({ ping: () => new Promise<string>(() => undefined) }));
    await vi.advanceTimersByTimeAsync(1000);
    await done;
    expect(log.warn).toHaveBeenCalledTimes(1);
  });
});
