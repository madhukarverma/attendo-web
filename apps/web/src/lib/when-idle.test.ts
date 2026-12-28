import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { whenIdle } from './when-idle';

// PERF-N-003: what a page doesn't wait for runs once the browser is idle.

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('PERF-N-003 work that waits for an idle page', () => {
  it('PERF-N-003 waits until the browser says so, and never forever', () => {
    const requestIdleCallback = vi.fn(() => 7);
    const cancelIdleCallback = vi.fn();
    vi.stubGlobal('window', { requestIdleCallback, cancelIdleCallback });
    const task = vi.fn();
    const stop = whenIdle(task);
    expect(requestIdleCallback).toHaveBeenCalledExactlyOnceWith(task, { timeout: 4000 });
    stop();
    expect(cancelIdleCallback).toHaveBeenCalledExactlyOnceWith(7);
  });

  it('PERF-N-003 waits 2 seconds in Safari, which has no word for it', () => {
    vi.stubGlobal('window', { setTimeout, clearTimeout });
    const [task, calledOff] = [vi.fn(), vi.fn()];
    whenIdle(task);
    whenIdle(calledOff)();
    vi.advanceTimersByTime(1999);
    expect(task).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(task).toHaveBeenCalledTimes(1);
    expect(calledOff).not.toHaveBeenCalled();
  });
});
