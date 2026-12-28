// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { showToast as ShowToast } from '../toasts';
import type { TellOfRelease } from './new-release';
import { OfflineApp } from './offline-app';

// 4.8: when the app asks to open without a connection, and how it says that a new version is ready.
// What it asks for is in open-offline.test.ts, and Background Sync in background-sync.test.tsx.

const openOffline = vi.hoisted(() =>
  vi.fn<(userId: string, pathname: string, tell: TellOfRelease) => Promise<void>>(() =>
    Promise.resolve(),
  ),
);
vi.mock('./open-offline', () => ({ openOffline }));
vi.mock('./background-sync', () => ({ useBackgroundSync: vi.fn() }));
const showToast = vi.hoisted(() => vi.fn<typeof ShowToast>());
vi.mock('../toasts', () => ({ showToast }));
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

const copy = { ready: 'A new version is ready', reload: 'Reload', close: 'Close' };
const App = ({ at }: { at: string }) => <OfflineApp pathname={at} copy={copy} />;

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
    const { rerender } = render(<App at="/app" />);
    expect(openOffline).not.toHaveBeenCalled();
    becomeIdle();
    await vi.waitFor(() => {
      expect(openOffline).toHaveBeenLastCalledWith('asha', '/app', expect.any(Function));
    });
    rerender(<App at="/app/classes" />);
    becomeIdle();
    await vi.waitFor(() => {
      expect(openOffline).toHaveBeenLastCalledWith('asha', '/app/classes', expect.any(Function));
    });
    expect(openOffline).toHaveBeenCalledTimes(2);
  });

  it('4.8 a page left before that is not asked for', () => {
    const { rerender, unmount } = render(<App at="/app" />);
    rerender(<App at="/app/tasks" />);
    expect(idle.tasks.size).toBe(1);
    unmount();
    expect(idle.tasks.size).toBe(0);
  });

  it('4.4.9 asks again after a sign-out that failed, which has taken the copies', async () => {
    const { rerender } = render(<App at="/app" />);
    becomeIdle();
    device.generation = 1;
    rerender(<App at="/app" />);
    becomeIdle();
    await vi.waitFor(() => {
      expect(openOffline).toHaveBeenCalledTimes(2);
    });
  });

  it('4.8 a new version says so in a toast that stays, with "Reload"', async () => {
    render(<App at="/app" />);
    becomeIdle();
    await vi.waitFor(() => {
      expect(openOffline).toHaveBeenCalledTimes(1);
    });
    const reload = vi.fn();
    openOffline.mock.calls[0]?.[2](reload);
    expect(showToast).toHaveBeenCalledExactlyOnceWith('A new version is ready', {
      action: { label: 'Reload', onClick: reload },
      close: 'Close',
      slot: 'release',
    });
    expect(reload).not.toHaveBeenCalled();
  });

  it('4.8 a failure is reported once, however many pages follow', async () => {
    const failure = new Error('no worker today');
    openOffline.mockRejectedValue(failure);
    const { rerender } = render(<App at="/app" />);
    becomeIdle();
    await vi.waitFor(() => {
      expect(reportLazily).toHaveBeenCalledExactlyOnceWith(failure);
    });
    rerender(<App at="/app/tasks" />);
    becomeIdle();
    await vi.waitFor(() => {
      expect(openOffline).toHaveBeenCalledTimes(2);
    });
    await Promise.resolve();
    expect(reportLazily).toHaveBeenCalledTimes(1);
  });

  it('4.8 `next dev`, whose files change all the time, has no worker', () => {
    vi.stubEnv('NODE_ENV', 'development');
    render(<App at="/app" />);
    expect(idle.tasks.size).toBe(0);
  });
});
