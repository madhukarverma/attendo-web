// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { later } from '../test/later';
import { reportError } from './sentry/report';
import { usePart } from './use-part';

// PERF-N-007: a part of a screen that is a chunk of its own, whose loading and failing the screen
// shows in its place (9.12). `React.lazy` would keep a failure until the page is loaded again.

vi.mock('./sentry/report', () => ({ reportError: vi.fn() }));

let arrival = later<string>();
const load = vi.fn(() => arrival.promise);

beforeEach(() => {
  vi.clearAllMocks();
  arrival = later();
});
afterEach(cleanup);

const open = (wanted: boolean) =>
  renderHook((props) => usePart(load, props.wanted), { initialProps: { wanted } });

/** Lets what the promises brought be shown. */
async function settled() {
  await act(async () => {
    await arrival.promise.catch(() => undefined);
  });
}

describe('PERF-N-007 a part that loads later', () => {
  it('PERF-N-007 is asked for when it is first wanted, once, and kept', async () => {
    const { result, rerender } = open(false);
    expect(load).not.toHaveBeenCalled();
    rerender({ wanted: true });
    expect(result.current).toEqual({ state: 'loading' });
    arrival.settle('swipe');
    await settled();
    expect(result.current).toEqual({ state: 'ready', value: 'swipe' });
    rerender({ wanted: false });
    rerender({ wanted: true });
    expect(result.current).toEqual({ state: 'ready', value: 'swipe' });
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('PERF-N-007 is there when it is wanted again, if it came in the meantime', async () => {
    const { result, rerender } = open(true);
    rerender({ wanted: false });
    arrival.settle('swipe');
    await settled();
    rerender({ wanted: true });
    expect(result.current).toEqual({ state: 'ready', value: 'swipe' });
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('SYS-900 one that didn’t arrive is reported, and asked for again', async () => {
    const { result } = open(true);
    const error = new Error('ChunkLoadError');
    arrival.fail(error);
    await settled();
    await vi.waitFor(() => {
      expect(reportError).toHaveBeenCalledExactlyOnceWith(error, 'SYS-900');
    });
    const { current: failed } = result;
    if (failed.state !== 'failed') throw new Error(`Not failed: ${failed.state}`);
    arrival = later();
    act(() => {
      failed.retry();
    });
    expect(result.current).toEqual({ state: 'loading' });
    arrival.settle('swipe');
    await settled();
    expect(result.current).toEqual({ state: 'ready', value: 'swipe' });
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('PERF-N-007 opened again after a failure, it tries by itself', async () => {
    const { result, rerender } = open(true);
    arrival.fail(new Error('ChunkLoadError'));
    await settled();
    expect(result.current.state).toBe('failed');
    rerender({ wanted: false });
    expect(load).toHaveBeenCalledTimes(1);
    arrival = later();
    rerender({ wanted: true });
    expect(result.current.state).toBe('loading');
    expect(load).toHaveBeenCalledTimes(2);
  });
});
