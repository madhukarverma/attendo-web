import { describe, expect, it, vi } from 'vitest';
import { RATE_LIMITS, createRateLimiter, limitKey, type WindowLimiter } from './rate-limit';

const secret = 'test-key-secret';

describe('SEC-S-018 rate limits', () => {
  it('SEC-S-018 AUTH-F-003 the limits are the spec values', () => {
    expect(RATE_LIMITS).toEqual({
      signIn: { tokens: 5, window: '10 m' },
      signUp: { tokens: 60, window: '1 h' },
      signUpEmail: { tokens: 3, window: '1 h' },
      passwordReset: { tokens: 3, window: '1 h' },
      resend: { tokens: 3, window: '1 h' },
      resendMinute: { tokens: 1, window: '60 s' },
      resendDay: { tokens: 5, window: '1 d' },
    });
  });

  it('SEC-S-018 the stored key is a keyed hash, never the email or the IP address', () => {
    const key = limitKey(['203.0.113.7', 'asha@example.com'], secret);
    expect(key).toMatch(/^[0-9a-f]{32}$/);
    expect(key).not.toContain('asha');
    expect(limitKey(['203.0.113.7', 'asha@example.com'], secret)).toBe(key);
    expect(limitKey(['203.0.113.7', 'ravi@example.com'], secret)).not.toBe(key);
    // The separator keeps ("a", "bc") and ("ab", "c") apart.
    expect(limitKey(['a', 'bc'], secret)).not.toBe(limitKey(['ab', 'c'], secret));
    // Without the secret the key can't be rebuilt from a guessed address.
    expect(limitKey(['203.0.113.7', 'asha@example.com'], 'another-secret')).not.toBe(key);
  });

  it('SEC-S-018 passes Upstash its answer and counts per name', async () => {
    const limit = vi.fn<WindowLimiter['limit']>(() => Promise.resolve({ success: false }));
    const windowFor = vi.fn(() => ({ limit }));
    const onUnavailable = vi.fn();
    const limiter = createRateLimiter(windowFor, onUnavailable, secret);
    expect(await limiter.allow('signIn', '203.0.113.7', 'asha@example.com')).toBe(false);
    expect(windowFor).toHaveBeenCalledWith('signIn');
    expect(limit).toHaveBeenCalledWith(limitKey(['203.0.113.7', 'asha@example.com'], secret));
    expect(onUnavailable).not.toHaveBeenCalled();
  });

  it('SEC-S-018 fails open, with a warning, when Upstash errors or times out', async () => {
    const onUnavailable = vi.fn();
    const throwing = createRateLimiter(
      () => ({ limit: () => Promise.reject(new Error('ECONNREFUSED')) }),
      onUnavailable,
      secret,
    );
    expect(await throwing.allow('signUp', '203.0.113.7')).toBe(true);
    // Upstash's own timeout answers success with reason "timeout".
    const slow = createRateLimiter(
      () => ({ limit: () => Promise.resolve({ success: true, reason: 'timeout' }) }),
      onUnavailable,
      secret,
    );
    expect(await slow.allow('resend', 'asha@example.com')).toBe(true);
    expect(onUnavailable.mock.calls).toEqual([['signUp'], ['resend']]);
  });
});
