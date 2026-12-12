import { describe, expect, it, vi } from 'vitest';
import { RATE_LIMITS, createRateLimiter, limitKey, type WindowLimiter } from './rate-limit';

describe('SEC-S-018 rate limits', () => {
  it('SEC-S-018 AUTH-F-003 the limits are the spec values', () => {
    expect(RATE_LIMITS).toEqual({
      signIn: { tokens: 5, window: '10 m' },
      signUp: { tokens: 3, window: '1 h' },
      passwordReset: { tokens: 3, window: '1 h' },
      resend: { tokens: 3, window: '1 h' },
      resendMinute: { tokens: 1, window: '60 s' },
      resendDay: { tokens: 5, window: '1 d' },
    });
  });

  it('SEC-S-018 the stored key is a hash, never the email or the IP address', () => {
    const key = limitKey(['203.0.113.7', 'asha@example.com']);
    expect(key).toMatch(/^[0-9a-f]{32}$/);
    expect(key).not.toContain('asha');
    expect(limitKey(['203.0.113.7', 'asha@example.com'])).toBe(key);
    expect(limitKey(['203.0.113.7', 'ravi@example.com'])).not.toBe(key);
    // The separator keeps ("a", "bc") and ("ab", "c") apart.
    expect(limitKey(['a', 'bc'])).not.toBe(limitKey(['ab', 'c']));
  });

  it('SEC-S-018 passes Upstash its answer and counts per name', async () => {
    const limit = vi.fn<WindowLimiter['limit']>(() => Promise.resolve({ success: false }));
    const windowFor = vi.fn(() => ({ limit }));
    const onUnavailable = vi.fn();
    const limiter = createRateLimiter(windowFor, onUnavailable);
    expect(await limiter.allow('signIn', '203.0.113.7', 'asha@example.com')).toBe(false);
    expect(windowFor).toHaveBeenCalledWith('signIn');
    expect(limit).toHaveBeenCalledWith(limitKey(['203.0.113.7', 'asha@example.com']));
    expect(onUnavailable).not.toHaveBeenCalled();
  });

  it('SEC-S-018 fails open, with a warning, when Upstash errors or times out', async () => {
    const onUnavailable = vi.fn();
    const throwing = createRateLimiter(
      () => ({ limit: () => Promise.reject(new Error('ECONNREFUSED')) }),
      onUnavailable,
    );
    expect(await throwing.allow('signUp', '203.0.113.7')).toBe(true);
    // Upstash's own timeout answers success with reason "timeout".
    const slow = createRateLimiter(
      () => ({ limit: () => Promise.resolve({ success: true, reason: 'timeout' }) }),
      onUnavailable,
    );
    expect(await slow.allow('resend', 'asha@example.com')).toBe(true);
    expect(onUnavailable.mock.calls).toEqual([['signUp'], ['resend']]);
  });
});
