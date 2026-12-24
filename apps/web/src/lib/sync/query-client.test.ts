// @vitest-environment jsdom
import { QueryObserver } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Spec 4.6 and 9.12: a screen's shared data goes on loading while the server can't be reached,
// and an error it answers with ends the query, reported once. In a browser's environment, since
// TanStack Query forgets nothing on a server.

const sentry = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('../sentry/report', () => sentry);

const { createQueryClient } = await import('./query-client');
const { TryLaterError } = await import('../supabase/rows');

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('4.6 the queries of shared data', () => {
  it("9.12 goes on asking while the server can't be reached, and reports nothing", async () => {
    const client = createQueryClient();
    let reachable = false;
    const queryFn = vi.fn(() =>
      reachable ? Promise.resolve('Asha') : Promise.reject(new TryLaterError('Failed to fetch')),
    );
    const answer = client.query({ queryKey: ['student'], queryFn });
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(client.getQueryState(['student'])?.status).toBe('pending');
    // Less and less often: 1, 2, 4, 8 and 16 seconds apart, then every half a minute.
    expect(queryFn).toHaveBeenCalledTimes(14);
    reachable = true;
    await vi.advanceTimersByTimeAsync(30_000);
    await expect(answer).resolves.toBe('Asha');
    expect(sentry.reportError).not.toHaveBeenCalled();
  });

  it('9.12 reports nothing either when its screen goes meanwhile', async () => {
    const client = createQueryClient();
    const queryFn = vi.fn(() => Promise.reject(new TryLaterError('Failed to fetch')));
    const screen = new QueryObserver(client, { queryKey: ['student'], queryFn });
    const leave = screen.subscribe(() => undefined);
    await vi.advanceTimersByTimeAsync(1_500);
    leave();
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    // It was waiting to ask a third time.
    expect(queryFn).toHaveBeenCalledTimes(2);
    expect(client.getQueryState(['student'])?.status).toBe('error');
    expect(sentry.reportError).not.toHaveBeenCalled();
  });

  it('SYS-900 an error from the server ends it at once, reported once, and keeps the last data', async () => {
    const client = createQueryClient();
    client.setQueryData(['student'], 'Asha');
    const refused = new Error('permission denied for table profiles');
    const queryFn = vi.fn(() => Promise.reject(refused));
    const answer = client.query({ queryKey: ['student'], queryFn, staleTime: 0 });
    await expect(answer).rejects.toThrow(refused);
    expect(queryFn).toHaveBeenCalledTimes(1);
    expect(client.getQueryData(['student'])).toBe('Asha');
    await vi.waitFor(() => {
      expect(sentry.reportError).toHaveBeenCalledExactlyOnceWith(refused, 'SYS-900');
    });
  });

  it('PERF-N-008 is fresh for 60 seconds, and stays when no screen uses it', async () => {
    const client = createQueryClient();
    const queryFn = vi.fn(() => Promise.resolve('Asha'));
    const ask = () => client.query({ queryKey: ['student'], queryFn });
    await ask();
    await vi.advanceTimersByTimeAsync(59_000);
    await ask();
    expect(queryFn).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2_000);
    await ask();
    expect(queryFn).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(24 * 60 * 60_000);
    expect(client.getQueryData(['student'])).toBe('Asha');
  });
});
