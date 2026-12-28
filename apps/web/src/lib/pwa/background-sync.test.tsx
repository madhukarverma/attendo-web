// @vitest-environment jsdom
import type { SyncChip } from '@attendo/sync';
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useBackgroundSync } from './background-sync';

// 4.4.7: the page's part in Background Sync. The worker's is in src/sw/open-pages.test.ts, and the
// browser's in e2e/offline.spec.ts.

const device = vi.hoisted((): { sync: () => void; chip: SyncChip | null } => ({
  sync: vi.fn(),
  chip: null,
}));
vi.mock('../sync/sync-provider', () => ({
  useDeviceSync: () => device,
  useSyncChip: () => device.chip,
}));

const register = vi.fn<(tag: string) => Promise<void>>();
/** The browser's service workers: what a page hears from its own. */
function workers(registration: object) {
  return Object.assign(new EventTarget(), { ready: Promise.resolve(registration) });
}

function show(chip: SyncChip) {
  device.chip = chip;
}

beforeEach(() => {
  register.mockResolvedValue();
  vi.stubGlobal('navigator', { serviceWorker: workers({ sync: { register } }) });
  show({ state: 'saved' });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('4.4.7 Background Sync, where the browser has it', () => {
  it('4.4.7 is asked for once changes wait for a connection, and only then', async () => {
    const { rerender } = renderHook(useBackgroundSync);
    for (const chip of [
      { state: 'saving' },
      { state: 'problem', code: 'SYNC-204' },
    ] satisfies SyncChip[]) {
      show(chip);
      rerender();
    }
    await Promise.resolve();
    expect(register).not.toHaveBeenCalled();
    show({ state: 'offline' });
    rerender();
    rerender();
    await vi.waitFor(() => {
      expect(register).toHaveBeenCalledExactlyOnceWith('attendo-sync');
    });
  });

  it('4.4.7 the page syncs when the worker asks for it, and for nothing else', () => {
    const { unmount } = renderHook(useBackgroundSync);
    const say = (data: unknown) =>
      navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data }));
    say({ type: 'something else' });
    say(null);
    expect(device.sync).not.toHaveBeenCalled();
    say({ type: 'sync' });
    expect(device.sync).toHaveBeenCalledTimes(1);
    unmount();
    say({ type: 'sync' });
    expect(device.sync).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['that has none', { serviceWorker: workers({}) }],
    ['without service workers', {}],
  ])('4.4.7 a browser %s goes on without', async (_which, browser) => {
    vi.stubGlobal('navigator', browser);
    show({ state: 'offline' });
    renderHook(useBackgroundSync);
    await Promise.resolve();
    expect(register).not.toHaveBeenCalled();
  });

  it('4.4.7 a student who has switched it off gets no error', async () => {
    register.mockRejectedValue(new DOMException('Permission denied', 'NotAllowedError'));
    show({ state: 'offline' });
    renderHook(useBackgroundSync);
    await vi.waitFor(() => {
      expect(register).toHaveBeenCalledTimes(1);
    });
  });
});
