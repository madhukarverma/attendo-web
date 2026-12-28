// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OfflineApp } from './offline-app';

// 4.8: when the app asks to open without a connection. What it asks for is in open-offline.test.ts.

const openOffline = vi.hoisted(() =>
  vi.fn<(userId: string, pathname: string) => Promise<void>>(() => Promise.resolve()),
);
vi.mock('./open-offline', () => ({ openOffline }));
const reportLazily = vi.hoisted(() => vi.fn());
vi.mock('../sentry/report-lazily', () => ({ reportLazily }));
const device = vi.hoisted(() => ({ userId: 'asha', generation: 0 }));
vi.mock('../sync/sync-provider', () => ({ useDeviceSync: () => device }));
/** The page is idle when the test says so. */
const idle = vi.hoisted(() => ({ tasks: new Set<() => void>() }));
vi.mock('../when-idle', () => ({
  whenIdle: (task: () => void) => {
    idle.tasks.add(task);
    return () => idle.tasks.delete(task);
  },
}));

function becomeIdle() {
  const tasks = [...idle.tasks];
  idle.tasks.clear();
  for (const task of tasks) task();
}

beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'production');
  device.generation = 0;
});
afterEach(() => {
  cleanup();
  idle.tasks.clear();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe('4.8 the app shell opens without a connection', () => {
  it('PERF-N-002 asks once the page is idle, for each page that is opened', async () => {
    const { rerender } = render(<OfflineApp pathname="/app" />);
    expect(openOffline).not.toHaveBeenCalled();
    becomeIdle();
    await vi.waitFor(() => {
      expect(openOffline).toHaveBeenLastCalledWith('asha', '/app');
    });
    rerender(<OfflineApp pathname="/app/classes" />);
    becomeIdle();
    await vi.waitFor(() => {
      expect(openOffline).toHaveBeenLastCalledWith('asha', '/app/classes');
    });
    expect(openOffline).toHaveBeenCalledTimes(2);
  });

  it('4.8 a page left before that is not asked for', () => {
    const { rerender, unmount } = render(<OfflineApp pathname="/app" />);
    rerender(<OfflineApp pathname="/app/tasks" />);
    expect(idle.tasks.size).toBe(1);
    unmount();
    expect(idle.tasks.size).toBe(0);
  });

  it('4.4.9 asks again after a sign-out that failed, which has taken the copies', async () => {
    const { rerender } = render(<OfflineApp pathname="/app" />);
    becomeIdle();
    device.generation = 1;
    rerender(<OfflineApp pathname="/app" />);
    becomeIdle();
    await vi.waitFor(() => {
      expect(openOffline).toHaveBeenCalledTimes(2);
    });
  });

  it('4.8 a failure is reported once, however many pages follow', async () => {
    const failure = new Error('no worker today');
    openOffline.mockRejectedValue(failure);
    const { rerender } = render(<OfflineApp pathname="/app" />);
    becomeIdle();
    await vi.waitFor(() => {
      expect(reportLazily).toHaveBeenCalledExactlyOnceWith(failure);
    });
    rerender(<OfflineApp pathname="/app/tasks" />);
    becomeIdle();
    await vi.waitFor(() => {
      expect(openOffline).toHaveBeenCalledTimes(2);
    });
    await Promise.resolve();
    expect(reportLazily).toHaveBeenCalledTimes(1);
  });

  it('4.8 `next dev`, whose files change all the time, has no worker', () => {
    vi.stubEnv('NODE_ENV', 'development');
    render(<OfflineApp pathname="/app" />);
    expect(idle.tasks.size).toBe(0);
  });
});
