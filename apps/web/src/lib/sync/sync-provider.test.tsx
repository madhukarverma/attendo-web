// @vitest-environment jsdom
import { userPreferencesDefaults } from '@attendo/db';
import type { SyncChip, SyncSnapshot } from '@attendo/sync';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { act, cleanup, render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { watchPreferences } from '../appearance/watch-preferences';

// The provider starts sync for the signed-in user, shares what the engine reports, passes on what
// the page saved, and gives the pages a query client (spec 4.4, 4.6).

const coordinate = vi.hoisted(() => {
  const listeners: { onSnapshot: (snapshot: SyncSnapshot) => void; onSignOut: () => void } = {
    onSnapshot: () => undefined,
    onSignOut: () => undefined,
  };
  return {
    listeners,
    sync: vi.fn(),
    changed: vi.fn(),
    stop: vi.fn(() => Promise.resolve()),
    signOut: vi.fn((clear: () => Promise<void>) => clear()),
    startSync: vi.fn(),
  };
});
vi.mock('./coordinate', () => ({
  startSync: coordinate.startSync.mockImplementation(
    (_userId: string, listeners: typeof coordinate.listeners) => {
      coordinate.listeners = listeners;
      const { sync, changed, stop, signOut } = coordinate;
      return { sync, changed, stop, signOut };
    },
  ),
}));
const session = vi.hoisted(() => ({
  holdsSession: vi.fn(() => true),
  leavePage: vi.fn(),
  reopenPage: vi.fn(() => true),
}));
vi.mock('./own-session', () => session);
const preferences = vi.hoisted(() => ({ unwatch: vi.fn(), watchPreferences: vi.fn() }));
vi.mock('../appearance/watch-preferences', () => ({
  watchPreferences: preferences.watchPreferences.mockImplementation(() => preferences.unwatch),
}));
const copies = vi.hoisted(() => ({ mirrorPreferences: vi.fn(), mirrorHomeLayout: vi.fn() }));
vi.mock('../appearance/appearance', () => copies);
vi.mock('../appearance/home-layout', () => copies);

interface Shared {
  onRestored: () => void;
  onError: (error: unknown) => void;
}
const shared = vi.hoisted(() => ({
  listeners: [] as Shared[],
  stop: vi.fn(),
  keepSharedData: vi.fn(),
}));
vi.mock('./shared-data', () => ({
  keepSharedData: shared.keepSharedData.mockImplementation(
    (_userId: string, _client: unknown, listeners: Shared) => {
      shared.listeners.push(listeners);
      return shared.stop;
    },
  ),
}));
const refused = vi.hoisted(() => ({ retryRefused: vi.fn(() => Promise.resolve()) }));
vi.mock('./retry-refused', () => refused);
const sentry = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('../sentry/report', () => sentry);

const { deviceChanged } = await import('./device-changes');
const { SyncProvider, useDeviceSync, useSyncChip, useSyncProblem } =
  await import('./sync-provider');

function report(chip: SyncChip): void {
  coordinate.listeners.onSnapshot({ chip, pending: 0, dead: 0, lastError: null });
}

function Probe() {
  const chip = useSyncChip();
  const client = useQueryClient();
  return (
    <p>
      {chip?.state ?? 'none'} {String(client.getDefaultOptions().queries?.staleTime)}
    </p>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  shared.listeners.length = 0;
});

type Device = ReturnType<typeof useDeviceSync>;
let device: Device | null = null;
function keepDevice(value: Device): void {
  device = value;
}

/** Hands the device sync to the test after each render. */
function DeviceProbe({ onDevice }: { onDevice: (value: Device) => void }) {
  const value = useDeviceSync();
  useEffect(() => {
    onDevice(value);
  });
  return null;
}

const elsewhere = vi.fn();

function renderWithDevice() {
  return render(
    <SyncProvider userId="user-1" onSignedOutElsewhere={elsewhere}>
      <Probe />
      <DeviceProbe onDevice={keepDevice} />
    </SyncProvider>,
  );
}

/** A screen that shows a query of the shared data. */
const askServer = vi.fn(() => Promise.resolve('from the server'));
function SharedScreen() {
  const { data } = useQuery({ queryKey: ['term'], queryFn: askServer });
  return <p>{data ?? 'loading'}</p>;
}

/** The provider has started keeping the shared data `times` times. */
async function sharedKept(times = 1): Promise<Shared> {
  await vi.waitFor(() => {
    expect(shared.listeners).toHaveLength(times);
  });
  const last = shared.listeners.at(-1);
  if (last === undefined) throw new Error('The shared data is not kept.');
  return last;
}

describe('4.4.8 the sync provider', () => {
  it('starts sync for the user, shares its chip, and stops on unmount', () => {
    const { unmount } = render(
      <SyncProvider userId="user-1">
        <Probe />
      </SyncProvider>,
    );
    expect(coordinate.startSync).toHaveBeenCalledWith('user-1', coordinate.listeners);
    expect(Object.keys(coordinate.listeners).sort()).toEqual(['onSignOut', 'onSnapshot']);
    expect(screen.getByText('none 60000')).toBeTruthy();
    act(() => {
      report({ state: 'offline' });
    });
    expect(screen.getByText('offline 60000')).toBeTruthy();
    unmount();
    expect(coordinate.stop).toHaveBeenCalledTimes(1);
  });

  it('SET-F-010 HOME-F-002 follows the preferences row into both stored copies, until unmounted', async () => {
    const { unmount } = renderWithDevice();
    await vi.waitFor(() => {
      expect(preferences.watchPreferences).toHaveBeenCalledTimes(1);
    });
    const [userId, , listener] = preferences.watchPreferences.mock.lastCall as Parameters<
      typeof watchPreferences
    >;
    expect(userId).toBe('user-1');
    expect(copies.mirrorPreferences).not.toHaveBeenCalled();
    const row = { ...userPreferencesDefaults(), deleted_at: null };
    listener(row);
    expect(copies.mirrorPreferences).toHaveBeenCalledExactlyOnceWith(row);
    expect(copies.mirrorHomeLayout).toHaveBeenCalledExactlyOnceWith('user-1', row.home_layout);
    unmount();
    expect(preferences.unwatch).toHaveBeenCalledTimes(1);
  });

  it('sync() asks for one now; 4.4.4 a change saved on this page is passed on without asking', () => {
    const { unmount } = renderWithDevice();
    device?.sync();
    expect(coordinate.sync).toHaveBeenCalledTimes(1);
    expect(coordinate.changed).not.toHaveBeenCalled();
    deviceChanged();
    expect(coordinate.changed).toHaveBeenCalledTimes(1);
    unmount();
    deviceChanged();
    expect(coordinate.changed).toHaveBeenCalledTimes(1);
  });

  it("4.4.9 starts nothing on a page that isn't the signed-in student's", () => {
    session.holdsSession.mockReturnValueOnce(false);
    renderWithDevice();
    expect(session.holdsSession).toHaveBeenCalledWith('user-1');
    expect(coordinate.startSync).not.toHaveBeenCalled();
    expect(preferences.watchPreferences).not.toHaveBeenCalled();
    // What still asks finds nothing running.
    device?.sync();
    expect(coordinate.sync).not.toHaveBeenCalled();
  });

  it('4.4.9 asks again whose page it is when the tab comes back into view, until it goes', () => {
    const { unmount } = renderWithDevice();
    session.holdsSession.mockClear();
    window.dispatchEvent(new Event('focus'));
    expect(session.holdsSession).toHaveBeenCalledTimes(1);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(session.holdsSession).toHaveBeenCalledTimes(2);
    const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(session.holdsSession).toHaveBeenCalledTimes(2);
    hidden.mockRestore();
    unmount();
    window.dispatchEvent(new Event('focus'));
    document.dispatchEvent(new Event('visibilitychange'));
    expect(session.holdsSession).toHaveBeenCalledTimes(2);
  });

  it('4.4.9 leave() stops following, signs every tab out, clears the device and the query cache', async () => {
    type Client = ReturnType<typeof useQueryClient>;
    const seen: { client: Client | null } = { client: null };
    function ClientProbe({ onClient }: { onClient: (value: Client) => void }) {
      const value = useQueryClient();
      useEffect(() => {
        onClient(value);
      });
      return null;
    }
    render(
      <SyncProvider userId="user-1">
        <DeviceProbe onDevice={keepDevice} />
        <ClientProbe
          onClient={(value) => {
            seen.client = value;
          }}
        />
      </SyncProvider>,
    );
    await vi.waitFor(() => {
      expect(preferences.watchPreferences).toHaveBeenCalled();
    });
    await sharedKept();
    seen.client?.setQueryData(['shared'], 1);
    const clear = vi.fn(() => {
      expect(shared.stop).toHaveBeenCalledTimes(1);
      return Promise.resolve();
    });
    await device?.leave(clear);
    expect(preferences.unwatch).toHaveBeenCalledTimes(1);
    expect(shared.stop).toHaveBeenCalledTimes(1);
    expect(coordinate.signOut).toHaveBeenCalledWith(clear);
    expect(clear).toHaveBeenCalledTimes(1);
    expect(seen.client?.getQueryData(['shared'])).toBeUndefined();
    // Nothing runs any more: a screen's sync request goes nowhere, and a second leave only
    // clears.
    device?.sync();
    expect(coordinate.sync).not.toHaveBeenCalled();
    const clearAgain = vi.fn(() => Promise.resolve());
    await device?.leave(clearAgain);
    expect(coordinate.signOut).toHaveBeenCalledTimes(1);
    expect(clearAgain).toHaveBeenCalledTimes(1);
  });

  it('4.4.9 another tab signing out: this one stops reading the database and leaves', async () => {
    renderWithDevice();
    await vi.waitFor(() => {
      expect(preferences.watchPreferences).toHaveBeenCalled();
    });
    await sharedKept();
    window.sessionStorage.setItem('picks', 'x');
    expect(session.leavePage).not.toHaveBeenCalled();
    coordinate.listeners.onSignOut();
    expect(shared.stop).toHaveBeenCalledTimes(1);
    // Nor can a save on this page, while /sign-in loads, make the database again.
    expect(session.leavePage).toHaveBeenCalledTimes(1);
    expect(preferences.unwatch).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.length).toBe(0);
    expect(elsewhere).toHaveBeenCalledTimes(1);
  });

  it('rejoin() starts sync again after a failed sign-out', async () => {
    renderWithDevice();
    const before = device?.generation ?? 0;
    await device?.leave(() => Promise.resolve());
    act(() => {
      device?.rejoin();
    });
    expect(session.reopenPage).toHaveBeenCalledTimes(1);
    expect(coordinate.startSync).toHaveBeenCalledTimes(2);
    // Whoever follows the device's data opens it again (use-device-data.ts).
    expect(device?.generation).toBe(before + 1);
    device?.sync();
    expect(coordinate.sync).toHaveBeenCalledTimes(1);
  });

  it('4.4.9 rejoin() starts nothing on a page that another tab has signed out meanwhile', async () => {
    renderWithDevice();
    const before = device?.generation;
    await device?.leave(() => Promise.resolve());
    session.reopenPage.mockReturnValueOnce(false);
    act(() => {
      device?.rejoin();
    });
    expect(coordinate.startSync).toHaveBeenCalledTimes(1);
    expect(device?.generation).toBe(before);
  });

  it('PERF-N-008 queries wait for the copy on this device, then ask the server', async () => {
    const { unmount } = render(
      <SyncProvider userId="user-1">
        <SharedScreen />
        <DeviceProbe onDevice={keepDevice} />
      </SyncProvider>,
    );
    const { onRestored } = await sharedKept();
    const client = shared.keepSharedData.mock.calls[0]?.[1] as ReturnType<typeof useQueryClient>;
    expect(shared.keepSharedData).toHaveBeenCalledWith('user-1', client, expect.anything());
    // Whatever leaves the page's memory would leave the device's copy too.
    expect(client.getDefaultOptions().queries?.gcTime).toBe(Infinity);
    expect(askServer).not.toHaveBeenCalled();
    act(onRestored);
    expect(askServer).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('from the server')).toBeTruthy();

    // A new start after a failed sign-out reads the copy again.
    act(() => {
      device?.rejoin();
    });
    client.removeQueries();
    const again = await sharedKept(2);
    expect(shared.stop).toHaveBeenCalledTimes(1);
    expect(askServer).toHaveBeenCalledTimes(1);
    act(again.onRestored);
    expect(askServer).toHaveBeenCalledTimes(2);
    unmount();
    expect(shared.stop).toHaveBeenCalledTimes(2);
  });

  it('PERF-N-008 queries go on when the copy cannot be kept', async () => {
    const failure = new Error('chunk not loaded');
    shared.keepSharedData.mockImplementationOnce(() => {
      throw failure;
    });
    render(
      <SyncProvider userId="user-1">
        <SharedScreen />
      </SyncProvider>,
    );
    expect(await screen.findByText('from the server')).toBeTruthy();
    await vi.waitFor(() => {
      expect(sentry.reportError).toHaveBeenCalledWith(failure, 'SYS-900');
    });
  });

  it('SYNC-204 retry() puts the refused changes back, then syncs', async () => {
    renderWithDevice();
    refused.retryRefused.mockImplementationOnce(() => {
      expect(coordinate.sync).not.toHaveBeenCalled();
      return Promise.resolve();
    });
    await device?.retry();
    expect(refused.retryRefused).toHaveBeenCalledWith('user-1');
    expect(coordinate.sync).toHaveBeenCalledTimes(1);
    refused.retryRefused.mockRejectedValueOnce(new Error('no storage'));
    await expect(device?.retry()).rejects.toThrow('no storage');
    expect(coordinate.sync).toHaveBeenCalledTimes(1);
  });

  it('SYNC-202 comes before SYNC-204, and a server out of reach is no problem to solve', () => {
    function Problem() {
      return <p>{useSyncProblem() ?? 'none'}</p>;
    }
    render(
      <SyncProvider userId="user-1">
        <Problem />
      </SyncProvider>,
    );
    expect(screen.getByText('none')).toBeTruthy();
    const states = [
      [{ dead: 0, lastError: null }, 'none'],
      [{ dead: 1, lastError: null }, 'SYNC-204'],
      [{ dead: 1, lastError: 'SYNC-201' }, 'SYNC-204'],
      [{ dead: 1, lastError: 'SYNC-202' }, 'SYNC-202'],
      [{ dead: 0, lastError: 'SYNC-202' }, 'SYNC-202'],
      [{ dead: 0, lastError: 'SYNC-201' }, 'none'],
    ] as const;
    for (const [state, expected] of states) {
      act(() => {
        coordinate.listeners.onSnapshot({ chip: { state: 'saved' }, pending: 0, ...state });
      });
      expect(screen.getByText(expected)).toBeTruthy();
    }
  });

  it('useDeviceSync needs the provider', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<DeviceProbe onDevice={keepDevice} />)).toThrow(
      'useDeviceSync needs a SyncProvider',
    );
    quiet.mockRestore();
  });
});
