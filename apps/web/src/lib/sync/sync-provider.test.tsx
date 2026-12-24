// @vitest-environment jsdom
import type { SyncChip, SyncSnapshot } from '@attendo/sync';
import { useQueryClient } from '@tanstack/react-query';
import { act, cleanup, render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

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
  closePage: vi.fn(),
  reopenPage: vi.fn(),
}));
vi.mock('./own-session', () => session);
const preferences = vi.hoisted(() => ({ unwatch: vi.fn(), watchPreferences: vi.fn() }));
vi.mock('../appearance/watch-preferences', () => ({
  watchPreferences: preferences.watchPreferences.mockImplementation(() => preferences.unwatch),
}));

const { deviceChanged } = await import('./device-changes');
const { SyncProvider, useDeviceSync, useSyncChip } = await import('./sync-provider');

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

  it('SET-F-010 follows the preferences row for the appearance, until unmounted', async () => {
    const { unmount } = renderWithDevice();
    await vi.waitFor(() => {
      expect(preferences.watchPreferences).toHaveBeenCalledWith('user-1', expect.any(Function));
    });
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
    seen.client?.setQueryData(['shared'], 1);
    const clear = vi.fn(() => {
      // The clearing itself still opens the database.
      expect(session.closePage).not.toHaveBeenCalled();
      return Promise.resolve();
    });
    await device?.leave(clear);
    // From now on a late save can't make the database again.
    expect(session.closePage).toHaveBeenCalledTimes(1);
    expect(preferences.unwatch).toHaveBeenCalledTimes(1);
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
    window.sessionStorage.setItem('picks', 'x');
    expect(session.closePage).not.toHaveBeenCalled();
    coordinate.listeners.onSignOut();
    // Nor can a save on this page, while /sign-in loads, make the database again.
    expect(session.closePage).toHaveBeenCalledTimes(1);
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

  it('useDeviceSync needs the provider', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<DeviceProbe onDevice={keepDevice} />)).toThrow(
      'useDeviceSync needs a SyncProvider',
    );
    quiet.mockRestore();
  });
});
