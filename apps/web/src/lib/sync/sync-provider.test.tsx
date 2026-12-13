// @vitest-environment jsdom
import type { SyncChip } from '@attendo/sync';
import { useQueryClient } from '@tanstack/react-query';
import { act, cleanup, render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// The provider starts sync for the signed-in user, shares the chip, and gives the pages a query
// client (spec 4.4, 4.6).

const coordinate = vi.hoisted(() => {
  const listeners: { onChip: (chip: SyncChip) => void; onSignOut: () => void } = {
    onChip: () => undefined,
    onSignOut: () => undefined,
  };
  return {
    listeners,
    sync: vi.fn(),
    stop: vi.fn(() => Promise.resolve()),
    signOut: vi.fn((clear: () => Promise<void>) => clear()),
    startSync: vi.fn(),
  };
});
vi.mock('./coordinate', () => ({
  startSync: coordinate.startSync.mockImplementation(
    (_userId: string, listeners: typeof coordinate.listeners) => {
      coordinate.listeners = listeners;
      return { sync: coordinate.sync, stop: coordinate.stop, signOut: coordinate.signOut };
    },
  ),
}));
const preferences = vi.hoisted(() => ({ unwatch: vi.fn(), watchPreferences: vi.fn() }));
vi.mock('../appearance/device-preferences', () => ({
  watchPreferences: preferences.watchPreferences.mockImplementation(() => preferences.unwatch),
}));

const { SyncProvider, useDeviceSync, useSyncChip } = await import('./sync-provider');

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
    expect(Object.keys(coordinate.listeners).sort()).toEqual(['onChip', 'onSignOut']);
    expect(screen.getByText('none 60000')).toBeTruthy();
    act(() => {
      coordinate.listeners.onChip({ state: 'offline' });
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

  it('a screen that saved asks for a sync', () => {
    renderWithDevice();
    device?.sync();
    expect(coordinate.sync).toHaveBeenCalledTimes(1);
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
    const clear = vi.fn(() => Promise.resolve());
    await device?.leave(clear);
    expect(preferences.unwatch).toHaveBeenCalledTimes(1);
    expect(coordinate.signOut).toHaveBeenCalledWith(clear);
    expect(clear).toHaveBeenCalledTimes(1);
    expect(seen.client?.getQueryData(['shared'])).toBeUndefined();
    // Nothing runs any more: a screen's sync request goes nowhere, and a second leave only
    // clears.
    device?.sync();
    expect(coordinate.sync).not.toHaveBeenCalled();
    await device?.leave(clear);
    expect(coordinate.signOut).toHaveBeenCalledTimes(1);
    expect(clear).toHaveBeenCalledTimes(2);
  });

  it('4.4.9 another tab signing out: this one stops reading the database and leaves', async () => {
    renderWithDevice();
    await vi.waitFor(() => {
      expect(preferences.watchPreferences).toHaveBeenCalled();
    });
    window.sessionStorage.setItem('picks', 'x');
    coordinate.listeners.onSignOut();
    expect(preferences.unwatch).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.length).toBe(0);
    expect(elsewhere).toHaveBeenCalledTimes(1);
  });

  it('rejoin() starts sync again after a failed sign-out', async () => {
    renderWithDevice();
    await device?.leave(() => Promise.resolve());
    act(() => {
      device?.rejoin();
    });
    expect(coordinate.startSync).toHaveBeenCalledTimes(2);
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
