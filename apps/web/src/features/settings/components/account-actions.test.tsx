// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { later } from '../../../test/later';
import { accountCopy } from '../copy-server';

// Settings › Account (AUTH-F-006, spec 4.4.9), and the one sign-out that it shares with the avatar's
// menu: changes that would be lost bring the SYNC-205 warning and the student decides; once the
// device has forgotten them (sign-out-store.test.ts), the server ends the session, the tab forgets
// the rest and /sign-in loads. A failure starts sync again.

vi.mock('next-intl/server', () => import('../../../test/intl'));
const order: string[] = [];
const device = vi.hoisted(() => ({
  userId: 'user-1',
  sync: vi.fn(),
  leave: vi.fn(),
  rejoin: vi.fn(),
}));
vi.mock('../../../lib/sync/sync-provider', () => ({ useDeviceSync: () => device }));
const store = vi.hoisted(() => ({
  leaveDevice: vi.fn<(device: unknown, agreed: number) => Promise<number>>(),
}));
vi.mock('../sign-out-store', () => store);
const auth = vi.hoisted(() => ({ signOutAction: vi.fn(), signOutEverywhereAction: vi.fn() }));
vi.mock('../../auth', () => auth);
const sentry = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('../../../lib/sentry/report', () => sentry);
const site = vi.hoisted(() => ({ siteAnswers: vi.fn<() => Promise<boolean>>() }));
vi.mock('../../../lib/site-answers', () => site);

const { AccountActions } = await import('./account-actions');
const { SignOutProvider, useSignOut } = await import('./sign-out-provider');
const copy = await accountCopy();
const onSignedOut = vi.fn(() => order.push('navigate'));

beforeEach(() => {
  order.length = 0;
  site.siteAnswers.mockResolvedValue(true);
  store.leaveDevice.mockImplementation(() => {
    order.push('device');
    return Promise.resolve(0);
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

/** The one sign-out, as the avatar's menu sees it. */
let shared: ReturnType<typeof useSignOut>;
function Menu() {
  const signOut = useSignOut();
  useEffect(() => {
    shared = signOut;
  });
  return null;
}

const page = (pathname: string) => (
  <SignOutProvider pathname={pathname} onSignedOut={onSignedOut}>
    <Menu />
    {pathname === '/app/settings/account' && <AccountActions copy={copy} />}
  </SignOutProvider>
);
const show = () => render(page('/app/settings/account'));
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });

describe('AUTH-F-006 sign out', () => {
  it('4.4.9 with nothing waiting: forgets the device, ends the session, loads sign-in', async () => {
    show();
    await userEvent.click(button('Sign out'));
    await vi.waitFor(() => {
      expect(onSignedOut).toHaveBeenCalledTimes(1);
    });
    expect(store.leaveDevice).toHaveBeenCalledExactlyOnceWith(device, 0);
    expect(order).toEqual(['device', 'server', 'navigate']);
    expect(window.localStorage.getItem('attendo-appearance')).toBeNull();
    expect(window.sessionStorage.length).toBe(0);
    expect(auth.signOutEverywhereAction).not.toHaveBeenCalled();
  });

  it('AUTH-F-006 everywhere ends every session', async () => {
    show();
    await userEvent.click(button('Sign out everywhere'));
    await vi.waitFor(() => {
      expect(onSignedOut).toHaveBeenCalledTimes(1);
    });
    expect(order).toEqual(['device', 'server everywhere', 'navigate']);
    expect(auth.signOutAction).not.toHaveBeenCalled();
  });

  it.each([
    ['Sign out', 'server'],
    ['Sign out everywhere', 'server everywhere'],
  ])(
    'SYNC-205 "%s" with waiting changes warns, with how many; "Sign out anyway" goes on',
    async (name, end) => {
      store.leaveDevice.mockResolvedValueOnce(3);
      show();
      await userEvent.click(button(name));
      const warning = await screen.findByRole('alert');
      expect(warning.textContent).toContain("You have changes that haven't synced yet. (SYNC-205)");
      expect(warning.textContent).toContain('3 changes on this device will be lost.');
      expect(warning.textContent).toContain('Sign out anyway?');
      expect(order).toEqual([]);
      await userEvent.click(button('Sign out anyway'));
      expect(document.activeElement).toBe(button(name));
      await vi.waitFor(() => {
        expect(onSignedOut).toHaveBeenCalledTimes(1);
      });
      // The student has agreed to lose these three.
      expect(store.leaveDevice).toHaveBeenLastCalledWith(device, 3);
      expect(order).toEqual(['device', end, 'navigate']);
    },
  );

  it('SYNC-205 a change saved since then isn’t lost either: the warning comes again, for all of them', async () => {
    store.leaveDevice.mockResolvedValueOnce(1).mockResolvedValueOnce(2);
    show();
    await userEvent.click(button('Sign out'));
    expect((await screen.findByRole('alert')).textContent).toContain('1 change on this device');
    await userEvent.click(button('Sign out anyway'));
    const warning = await screen.findByRole('alert');
    expect(warning.textContent).toContain('2 changes on this device will be lost.');
    expect(document.activeElement).toBe(warning);
    expect(order).toEqual([]);
    await userEvent.click(button('Sign out anyway'));
    await vi.waitFor(() => {
      expect(onSignedOut).toHaveBeenCalledTimes(1);
    });
    expect(store.leaveDevice.mock.calls.map(([, agreed]) => agreed)).toEqual([0, 1, 2]);
  });

  it('SYNC-205 one waiting change says so; "Keep me signed in" changes nothing', async () => {
    store.leaveDevice.mockResolvedValueOnce(1);
    show();
    await userEvent.click(button('Sign out everywhere'));
    const warning = await screen.findByRole('alert');
    expect(warning.textContent).toContain('1 change on this device will be lost.');
    // A11Y-N-001: the warning takes focus, and focus goes back to the button after "Keep".
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(warning);
    });
    await userEvent.click(button('Keep me signed in'));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(document.activeElement).toBe(button('Sign out everywhere'));
    expect(order).toEqual([]);
    expect(window.localStorage.getItem('attendo-appearance')).not.toBeNull();
  });

  it('4.4.9 a site that can’t be reached: says so and does nothing, after the warning too', async () => {
    site.siteAnswers.mockResolvedValue(false);
    show();
    await userEvent.click(button('Sign out'));
    expect((await screen.findByRole('alert')).textContent).toBe(copy.offline);
    expect(store.leaveDevice).not.toHaveBeenCalled();

    site.siteAnswers.mockResolvedValueOnce(true);
    store.leaveDevice.mockResolvedValueOnce(1);
    await userEvent.click(button('Sign out'));
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out anyway' }));
    expect((await screen.findByRole('alert')).textContent).toBe(copy.offline);
    expect(order).toEqual([]);
  });

  it('SYS-900 an action that gets no answer is given up after 30 seconds, and sync starts again', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    onTestFinished(() => void vi.useRealTimers());
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });
    auth.signOutAction.mockReturnValue(new Promise(() => undefined));
    show();
    await user.click(button('Sign out'));
    await vi.waitFor(() => {
      expect(auth.signOutAction).toHaveBeenCalledTimes(1);
    });
    await act(() => vi.advanceTimersByTimeAsync(29_000));
    expect(button('Sign out').ariaBusy).toBe('true');
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect((await screen.findByRole('alert')).textContent).toContain('(SYS-900)');
    expect(device.rejoin).toHaveBeenCalledTimes(1);
    expect(onSignedOut).not.toHaveBeenCalled();
  });

  it('SYS-500 everywhere failing on the server: sync starts again and the error shows', async () => {
    auth.signOutEverywhereAction.mockResolvedValue({ ok: false, code: 'SYS-500' });
    show();
    await userEvent.click(button('Sign out everywhere'));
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
    await userEvent.click(button('Sign out'));
    expect((await screen.findByRole('alert')).textContent).toContain('(SYS-900)');
    await vi.waitFor(() => {
      expect(sentry.reportError).toHaveBeenCalledWith(failure, 'SYS-900');
    });
    expect(device.rejoin).toHaveBeenCalledTimes(1);
  });

  it('SYS-900 a device step that fails is reported, and nothing reaches the server', async () => {
    const failure = new Error('blocked');
    store.leaveDevice.mockRejectedValue(failure);
    show();
    await userEvent.click(button('Sign out'));
    expect((await screen.findByRole('alert')).textContent).toContain('(SYS-900)');
    expect(auth.signOutAction).not.toHaveBeenCalled();
    // The device's part has started sync again itself, if it had stopped it.
    expect(device.rejoin).not.toHaveBeenCalled();
    await vi.waitFor(() => {
      expect(sentry.reportError).toHaveBeenCalledWith(failure, 'SYS-900');
    });
  });
});

describe('4.4.9 one sign-out for the whole page', () => {
  it('while one goes on, the other button waits, and the menu starts no second one', async () => {
    const answer = later<number>();
    store.leaveDevice.mockReturnValue(answer.promise);
    show();
    await userEvent.click(button('Sign out'));
    expect(button('Sign out').ariaBusy).toBe('true');
    expect(button('Sign out everywhere').disabled).toBe(true);
    act(() => {
      shared.start({ kind: 'local', place: 'menu' });
    });
    expect(shared.state).toEqual({ step: 'busy', kind: 'local', place: 'settings' });
    answer.settle(0);
    await vi.waitFor(() => {
      expect(onSignedOut).toHaveBeenCalledTimes(1);
    });
    expect(store.leaveDevice).toHaveBeenCalledTimes(1);
  });

  it('asked for in the menu, it is told of there, and both buttons wait', async () => {
    store.leaveDevice.mockResolvedValueOnce(1);
    show();
    act(() => {
      shared.start({ kind: 'local', place: 'menu' });
    });
    await vi.waitFor(() => {
      expect(shared.state).toMatchObject({ step: 'confirm', place: 'menu', unsynced: 1 });
    });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(button('Sign out').ariaBusy).toBeNull();
    expect([button('Sign out').disabled, button('Sign out everywhere').disabled]).toEqual([
      true,
      true,
    ]);
  });

  it('on another page the header tells of what still goes on, for as long as it does', async () => {
    const answer = later<number>();
    store.leaveDevice.mockReturnValueOnce(answer.promise);
    const { rerender } = show();
    await userEvent.click(button('Sign out everywhere'));
    for (const pathname of ['/app/classes', '/app/tasks', '/app']) {
      rerender(page(pathname));
      expect(shared.state).toEqual({ step: 'busy', kind: 'everywhere', place: 'menu' });
    }
    answer.settle(2);
    await vi.waitFor(() => {
      expect(shared.state).toMatchObject({ step: 'confirm', kind: 'everywhere', place: 'menu' });
    });
  });

  it('an answer may come while the next page is on its way: it stays for that one, no longer', async () => {
    store.leaveDevice.mockResolvedValueOnce(1);
    const { rerender } = show();
    await userEvent.click(button('Sign out'));
    await screen.findByRole('alert');
    expect(shared.state).toMatchObject({ step: 'confirm', place: 'settings' });
    rerender(page('/app'));
    expect(shared.state).toMatchObject({ step: 'confirm', place: 'menu', unsynced: 1 });
    rerender(page('/app/settings/account'));
    expect(shared.state).toEqual({ step: 'idle' });
    expect(button('Sign out').disabled).toBe(false);
  });
});
