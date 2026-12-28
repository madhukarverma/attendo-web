// @vitest-environment jsdom
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { accountCopy } from '../copy-server';

// Settings › Account (AUTH-F-006, spec 4.4.9): a final push first; waiting changes bring the
// SYNC-205 warning and the student decides; then sync stops in every tab and the device database
// is deleted under the sync lock, the server ends the session, the tab forgets the rest and
// /sign-in loads. A failure starts sync again.

vi.mock('next-intl/server', () => import('../../../test/intl'));
const order: string[] = [];
const device = vi.hoisted(() => ({
  userId: 'user-1',
  sync: vi.fn(),
  leave: vi.fn(),
  rejoin: vi.fn(),
}));
vi.mock('../../../lib/sync/sync-provider', () => ({ useDeviceSync: () => device }));
const store = vi.hoisted(() => ({ checkSignOut: vi.fn(), clearDevice: vi.fn() }));
vi.mock('../sign-out-store', () => store);
const auth = vi.hoisted(() => ({ signOutAction: vi.fn(), signOutEverywhereAction: vi.fn() }));
vi.mock('../../auth', () => auth);
const sentry = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('../../../lib/sentry/report', () => sentry);

const { AccountActions } = await import('./account-actions');
const { useSignOut } = await import('../hooks/use-sign-out');
const copy = await accountCopy();
const onSignedOut = vi.fn(() => order.push('navigate'));

let online = true;
beforeEach(() => {
  online = true;
  order.length = 0;
  vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online);
  store.checkSignOut.mockResolvedValue({ unsynced: 0, warning: null });
  store.clearDevice.mockImplementation(() => {
    order.push('clear');
    return Promise.resolve();
  });
  device.leave.mockImplementation((clear: () => Promise<void>) => {
    order.push('leave');
    return clear();
  });
  auth.signOutAction.mockImplementation(() => {
    order.push('server');
    return Promise.resolve({ ok: true });
  });
  auth.signOutEverywhereAction.mockImplementation(() => {
    order.push('server everywhere');
    return Promise.resolve({ ok: true });
  });
  window.localStorage.setItem('attendo-appearance', '{"theme":"dark"}');
  window.sessionStorage.setItem('attendo-onboarding', 'picks');
});
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

function show() {
  render(<AccountActions copy={copy} onSignedOut={onSignedOut} />);
}

describe('AUTH-F-006 sign out', () => {
  it('4.4.9 with nothing waiting: stops sync, forgets the device, ends the session, loads sign-in', async () => {
    show();
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await vi.waitFor(() => {
      expect(onSignedOut).toHaveBeenCalledTimes(1);
    });
    expect(store.checkSignOut).toHaveBeenCalledWith('user-1');
    expect(order).toEqual(['leave', 'clear', 'server', 'navigate']);
    expect(store.clearDevice).toHaveBeenCalledWith('user-1');
    expect(window.localStorage.getItem('attendo-appearance')).toBeNull();
    expect(window.sessionStorage.length).toBe(0);
    expect(auth.signOutEverywhereAction).not.toHaveBeenCalled();
  });

  it('AUTH-F-006 everywhere ends every session', async () => {
    show();
    await userEvent.click(screen.getByRole('button', { name: 'Sign out everywhere' }));
    await vi.waitFor(() => {
      expect(onSignedOut).toHaveBeenCalledTimes(1);
    });
    expect(order).toEqual(['leave', 'clear', 'server everywhere', 'navigate']);
    expect(auth.signOutAction).not.toHaveBeenCalled();
  });

  it.each([
    ['Sign out', 'server'],
    ['Sign out everywhere', 'server everywhere'],
  ])(
    'SYNC-205 "%s" with waiting changes warns, with how many; "Sign out anyway" goes on',
    async (name, end) => {
      store.checkSignOut.mockResolvedValue({ unsynced: 3, warning: 'SYNC-205' });
      show();
      await userEvent.click(screen.getByRole('button', { name }));
      const warning = await screen.findByRole('alert');
      expect(warning.textContent).toContain("You have changes that haven't synced yet. (SYNC-205)");
      expect(warning.textContent).toContain('3 changes on this device will be lost.');
      expect(warning.textContent).toContain('Sign out anyway?');
      expect(device.leave).not.toHaveBeenCalled();
      await userEvent.click(screen.getByRole('button', { name: 'Sign out anyway' }));
      expect(document.activeElement).toBe(screen.getByRole('button', { name }));
      await vi.waitFor(() => {
        expect(onSignedOut).toHaveBeenCalledTimes(1);
      });
      // The student decided: no second check.
      expect(store.checkSignOut).toHaveBeenCalledTimes(1);
      expect(order).toEqual(['leave', 'clear', end, 'navigate']);
    },
  );

  it('SYNC-205 one waiting change says so; "Keep me signed in" changes nothing', async () => {
    store.checkSignOut.mockResolvedValue({ unsynced: 1, warning: 'SYNC-205' });
    show();
    await userEvent.click(screen.getByRole('button', { name: 'Sign out everywhere' }));
    const warning = await screen.findByRole('alert');
    expect(warning.textContent).toContain('1 change on this device will be lost.');
    // A11Y-N-001: the warning takes focus, and focus goes back to the button after "Keep".
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(warning);
    });
    await userEvent.click(screen.getByRole('button', { name: 'Keep me signed in' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Sign out everywhere' }),
    );
    expect(order).toEqual([]);
    expect(window.localStorage.getItem('attendo-appearance')).not.toBeNull();
  });

  it('offline: says sign-out needs a connection and does nothing', async () => {
    online = false;
    show();
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect((await screen.findByRole('alert')).textContent).toBe(copy.offline);
    expect(store.checkSignOut).not.toHaveBeenCalled();
    expect(order).toEqual([]);
  });

  it('SYS-500 everywhere failing on the server: sync starts again and the error shows', async () => {
    auth.signOutEverywhereAction.mockResolvedValue({ ok: false, code: 'SYS-500' });
    show();
    await userEvent.click(screen.getByRole('button', { name: 'Sign out everywhere' }));
    expect((await screen.findByRole('alert')).textContent).toContain('(SYS-500)');
    expect(device.rejoin).toHaveBeenCalledTimes(1);
    expect(onSignedOut).not.toHaveBeenCalled();
    // Still signed in: this device keeps its appearance and the tab's storage.
    expect(window.localStorage.getItem('attendo-appearance')).not.toBeNull();
    expect(window.sessionStorage.length).toBe(1);
  });

  it('SYS-900 an action that can not be reached is reported; sync starts again', async () => {
    const failure = new TypeError('Failed to fetch');
    auth.signOutAction.mockRejectedValue(failure);
    show();
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect((await screen.findByRole('alert')).textContent).toContain('(SYS-900)');
    await vi.waitFor(() => {
      expect(sentry.reportError).toHaveBeenCalledWith(failure, 'SYS-900');
    });
    expect(device.rejoin).toHaveBeenCalledTimes(1);
  });

  it('SYS-900 a device step that fails is reported, nothing reaches the server, sync starts again', async () => {
    const failure = new Error('blocked');
    store.clearDevice.mockRejectedValue(failure);
    show();
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect((await screen.findByRole('alert')).textContent).toContain('(SYS-900)');
    expect(auth.signOutAction).not.toHaveBeenCalled();
    expect(device.rejoin).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => {
      expect(sentry.reportError).toHaveBeenCalledWith(failure, 'SYS-900');
    });
  });

  it('the other button waits while one is busy', async () => {
    let finish: (value: { unsynced: number; warning: null }) => void = () => undefined;
    store.checkSignOut.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    show();
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await vi.waitFor(() => {
      expect(store.checkSignOut).toHaveBeenCalled();
    });
    expect(screen.getByRole('button', { name: 'Sign out' }).getAttribute('aria-busy')).toBe('true');
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Sign out everywhere' }).disabled,
    ).toBe(true);
    finish({ unsynced: 0, warning: null });
    await vi.waitFor(() => {
      expect(onSignedOut).toHaveBeenCalled();
    });
  });

  it('once it has begun, neither another press nor another page changes it', async () => {
    const { result } = renderHook(() => useSignOut(onSignedOut));
    act(() => {
      result.current.start('local');
    });
    act(() => {
      result.current.start('everywhere');
      result.current.forget();
    });
    expect(result.current.state).toEqual({ step: 'busy', kind: 'local' });
    await vi.waitFor(() => {
      expect(onSignedOut).toHaveBeenCalled();
    });
    expect(order).toEqual(['leave', 'clear', 'server', 'navigate']);
  });
});
