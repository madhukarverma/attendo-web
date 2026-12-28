// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Suspense, use, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { academic, student } from '../../../test/classes';
import { later } from '../../../test/later';

// The app's header (spec 8.3, HOME-F-001): the bell, and the avatar with its menu. The menu's own
// keys and movement are proved in packages/ui (panels.test.tsx, e2e/panels.spec.ts), and signing
// out in account-actions.test.tsx.

vi.hoisted(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'ci-placeholder-anon-key-not-a-secret');
});
vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('next/link', () => import('../../../test/link'));
const router = vi.hoisted(() => ({ push: vi.fn<(href: string) => void>() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('../../../features/academics', () => import('../../../test/classes'));
type SignOut = ReturnType<typeof import('../../../features/settings').useSignOut>;
const signOut = vi.hoisted(() => {
  const now: { state: SignOut['state'] } = { state: { step: 'idle' } };
  return Object.assign(now, { start: vi.fn(), confirm: vi.fn(), forget: vi.fn() });
});
vi.mock('../../../features/settings', async (original) => ({
  ...(await original<typeof import('../../../features/settings')>()),
  useSignOut: () => signOut,
}));
vi.mock('../../../lib/sentry/report', () => ({ reportError: vi.fn() }));

/** The menu's file. Once it has come it stays, so the tests that hold it back are the first ones. */
const file = vi.hoisted(() => ({ asked: 0, arrival: Promise.resolve<unknown>(undefined) }));
vi.mock('@attendo/ui/components/menu', async (original) => {
  file.asked += 1;
  await file.arrival;
  return original();
});

const { AppHeader } = await import('./app-header');
const { shellCopy } = await import('./shell-copy-server');
const copy = await shellCopy();

/** Pages that are still on their way. */
let coming: Partial<Record<string, Promise<unknown>>>;

function Page({ path }: { path: string }) {
  const wait = coming[path];
  if (wait !== undefined) use(wait);
  return <main>{path}</main>;
}

/** The header over a page, with a router that goes on once the next page has arrived. */
function App({ at }: { at: string }) {
  const [path, setPath] = useState(at);
  router.push.mockImplementation(setPath);
  return (
    <>
      <AppHeader copy={copy} pathname={path} />
      <label>
        Note <input />
      </label>
      <a
        href="#tasks"
        onClick={() => {
          setPath('/app/tasks');
        }}
      >
        Tasks
      </a>
      <Suspense>
        <Page path={path} />
      </Suspense>
    </>
  );
}

const avatar = () => screen.getByRole('button', { name: 'Account menu' });
const busy = () => {
  const button = avatar();
  // The sign for the eye, and the one for a screen reader.
  const signs = [button.querySelector('.ui-spinner') !== null, button.ariaBusy === 'true'];
  if (signs[0] !== signs[1]) throw new Error(`One sign without the other: ${String(signs)}`);
  return signs[0];
};
/** Presses the avatar, and waits for its menu. */
async function openMenu() {
  await userEvent.click(avatar());
  return screen.findByRole('menu', { name: 'Account menu' });
}
/** Lets what has settled be drawn. */
const settle = () => act(() => new Promise((drawn) => setTimeout(drawn, 20)));

beforeEach(() => {
  Element.prototype.getAnimations = () => [];
  academic.data = student();
  coming = {};
  file.arrival = Promise.resolve();
  signOut.state = { step: 'idle' };
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

/** The file doesn't come, this time. */
async function never({ fail }: { fail: (error: Error) => void }) {
  fail(new Error('ChunkLoadError'));
  await settle();
}

describe('PERF-N-003 the menu comes with the first press', () => {
  it('PERF-N-003 it is asked for when the pointer or the focus comes near, and says nothing of it', async () => {
    const [pointed, focused] = [later(), later()];
    file.arrival = pointed.promise;
    render(<App at="/app" />);
    expect(file.asked).toBe(0);
    fireEvent.pointerEnter(avatar());
    await settle();
    expect(file.asked).toBe(1);
    expect(busy()).toBe(false);
    await never(pointed);
    file.arrival = focused.promise;
    act(() => {
      avatar().focus();
    });
    await settle();
    expect(file.asked).toBe(2);
    await never(focused);
    expect(busy()).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each([
    [
      'to another page',
      () => {
        fireEvent.click(screen.getByRole('link', { name: 'Tasks' }));
      },
    ],
    [
      'to a field',
      () => {
        screen.getByRole('textbox').focus();
      },
    ],
    [
      'to something that takes no focus',
      () => {
        fireEvent.pointerDown(screen.getByRole('main'));
      },
    ],
  ])('SYS-900 whoever has gone on %s doesn’t hear of the menu any more', async (_where, goOn) => {
    const held = later();
    file.arrival = held.promise;
    render(<App at="/app" />);
    await userEvent.click(avatar());
    expect(busy()).toBe(true);
    act(goOn);
    expect(busy()).toBe(false);
    await never(held);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('menu')).toBeNull();
    expect(busy()).toBe(false);
  });

  it('SYS-900 without its file, the avatar asks for it again too', async () => {
    const first = later();
    file.arrival = first.promise;
    render(<App at="/app" />);
    await userEvent.click(avatar());
    await never(first);
    expect(screen.getByRole('alert').textContent).toContain('(SYS-900)');
    const second = later();
    file.arrival = second.promise;
    await userEvent.click(avatar());
    expect(screen.queryByRole('alert')).toBeNull();
    expect(busy()).toBe(true);
    await never(second);
    expect(screen.getByRole('alert')).toBeTruthy();
  });

  it('PERF-N-004 SYS-900 the avatar says it is on its way, or that it never came, with another try', async () => {
    const first = later();
    file.arrival = first.promise;
    render(<App at="/app" />);
    expect(busy()).toBe(false);
    expect(avatar().getAttribute('aria-haspopup')).toBe('menu');
    expect(avatar().getAttribute('aria-expanded')).toBe('false');
    await userEvent.click(avatar());
    expect(busy()).toBe(true);
    first.fail(new Error('ChunkLoadError'));
    expect((await screen.findByRole('alert')).textContent).toContain('(SYS-900)');
    expect(busy()).toBe(false);

    const second = later();
    file.arrival = second.promise;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.queryByRole('alert')).toBeNull();
    // The button that had the focus is gone.
    expect(document.activeElement).toBe(avatar());
    expect(busy()).toBe(true);
    second.settle(undefined);
    expect(await screen.findByRole('menu', { name: 'Account menu' })).toBeTruthy();
    expect(busy()).toBe(false);
    expect(avatar().getAttribute('aria-expanded')).toBe('true');
  });

  it('A11Y-N-001 a file that comes after the student has gone on leaves the focus on the avatar', async () => {
    render(<App at="/app" />);
    act(() => {
      avatar().focus();
      // Pressed, and then the page changes, before the file has had the time to come.
      fireEvent.click(avatar());
      fireEvent.click(screen.getByRole('link', { name: 'Tasks' }));
    });
    await settle();
    expect(screen.getByRole('main').textContent).toBe('/app/tasks');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(avatar());
    await openMenu();
  });
});

describe('8.3 the avatar and its menu', () => {
  it('HOME-F-001 shows the first letter of the name, once the device knows it', () => {
    academic.data = { state: 'loading' };
    const { rerender } = render(<App at="/app" />);
    expect(avatar().textContent).toBe('');
    expect(avatar().querySelector('svg')).not.toBeNull();
    // Nothing is on its way that a press has asked for.
    expect(busy()).toBe(false);
    academic.data = student({ displayName: 'asha Rao' });
    rerender(<App at="/app" />);
    expect(avatar().textContent).toBe('A');
    expect(avatar().querySelector('svg')).toBeNull();
  });

  it('HOME-F-001 has what the bottom bar has no room for, then "Sign out"', async () => {
    render(<App at="/app/settings/appearance" />);
    const items = within(await openMenu()).getAllByRole('menuitem');
    expect(items.map((item) => [item.textContent, item.getAttribute('href')])).toEqual([
      ['Groups', '/app/groups'],
      ['Calendar', '/app/calendar'],
      ['Timetable', '/app/timetable'],
      ['Friends', '/app/friends'],
      ['Settings', '/app/settings'],
      ['Sign out', null],
    ]);
    // A page inside Settings is a page of Settings.
    expect(
      items.filter((item) => item.ariaCurrent === 'page').map(({ textContent }) => textContent),
    ).toEqual(['Settings']);
    // OPS-N-006: one of the five is chosen, so none is fetched ahead.
    expect(items.slice(0, 5).every(({ dataset }) => dataset.prefetch === 'false')).toBe(true);
  });

  it('4.8 has "Install app" while the browser offers it, which then asks the student', async () => {
    render(<App at="/app" />);
    const prompt = vi.fn(() => Promise.resolve());
    const offerToInstall = () => {
      const offer = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
        prompt,
      });
      act(() => {
        window.dispatchEvent(offer);
      });
      // Nothing pops up by itself (Stage 2 D7).
      expect(offer.defaultPrevented).toBe(true);
    };
    const labels = () => screen.getAllByRole('menuitem').map(({ textContent }) => textContent);
    offerToInstall();
    await openMenu();
    expect(labels().slice(-3)).toEqual(['Settings', 'Install app', 'Sign out']);
    expect(prompt).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('menuitem', { name: 'Install app' }));
    expect(prompt).toHaveBeenCalledTimes(1);
    // Each offer is good for one question; after a "no" the browser makes another.
    await openMenu();
    expect(labels()).not.toContain('Install app');
    offerToInstall();
    expect(labels()).toContain('Install app');
    act(() => {
      window.dispatchEvent(new Event('appinstalled'));
    });
    expect(labels()).not.toContain('Install app');
    expect(prompt).toHaveBeenCalledTimes(1);
  });

  it('A11Y-N-001 opened by a key, it has the focus on its first item', async () => {
    render(<App at="/app" />);
    act(() => {
      avatar().focus();
    });
    await userEvent.keyboard('{Enter}');
    const first = await screen.findByRole('menuitem', { name: 'Groups' });
    expect(document.activeElement).toBe(first);
    cleanup();
    render(<App at="/app" />);
    const menu = await openMenu();
    expect(document.activeElement).toBe(menu);
  });

  it('PERF-N-004 the avatar says that the page chosen in the menu is on its way', async () => {
    const { promise, settle: arrive } = later();
    coming['/app/friends'] = promise;
    render(<App at="/app" />);
    await openMenu();
    // Awaited, as React asks for where a page suspends.
    const friends = screen.getByRole('menuitem', { name: 'Friends' });
    await act(() => Promise.resolve(fireEvent.click(friends)));
    expect(router.push).toHaveBeenCalledExactlyOnceWith('/app/friends');
    await waitFor(() => {
      expect(screen.queryByRole('menu')).toBeNull();
    });
    expect(busy()).toBe(true);
    // Meanwhile the page it was opened on stays.
    expect(screen.getByRole('main').textContent).toBe('/app');
    arrive(undefined);
    await settle();
    expect(screen.getByRole('main').textContent).toBe('/app/friends');
    expect(busy()).toBe(false);
    expect(document.activeElement).toBe(avatar());
  });

  it('9.9 on phones the bell leads to Notifications, and is marked there', () => {
    render(<App at="/app" />);
    const bell = () => screen.getByRole('link', { name: 'Notifications' });
    expect(bell().getAttribute('href')).toBe('/app/notifications');
    expect(bell().ariaCurrent).toBeNull();
    cleanup();
    render(<App at="/app/notifications" />);
    expect(bell().ariaCurrent).toBe('page');
  });
});

describe('AUTH-F-006 signing out from the menu', () => {
  it('AUTH-F-006 "Sign out" is for this device, and the avatar says so while it goes on', async () => {
    const { rerender } = render(<App at="/app" />);
    await openMenu();
    await userEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }));
    expect(signOut.start).toHaveBeenCalledExactlyOnceWith({ kind: 'local', place: 'menu' });
    signOut.state = { step: 'busy', kind: 'local', place: 'menu' };
    rerender(<App at="/app" />);
    const button = screen.getByRole('button', { name: 'Signing out…' });
    expect(button.ariaBusy).toBe('true');
    expect(button.querySelector('.ui-spinner')).not.toBeNull();
  });

  it('AUTH-F-006 what comes of it stands under the header, unless Settings was asked', () => {
    signOut.state = { step: 'offline', kind: 'local', place: 'settings' };
    const { rerender } = render(<App at="/app" />);
    expect(screen.queryByRole('alert')).toBeNull();
    signOut.state = { step: 'offline', kind: 'local', place: 'menu' };
    rerender(<App at="/app" />);
    expect(screen.getByRole('alert').textContent).toBe(copy.signOut.offline);
  });

  it.each([
    ['Sign out anyway', signOut.confirm],
    ['Keep me signed in', signOut.forget],
  ])('SYNC-205 "%s" does so, with the focus back on the avatar', async (choice, chosen) => {
    signOut.state = { step: 'confirm', kind: 'local', place: 'menu', unsynced: 2 };
    render(<App at="/app" />);
    const warning = screen.getByRole('alert');
    expect(warning.textContent).toContain('2 changes on this device will be lost.');
    // It stands under the header, before the page.
    const order = screen.getByRole('banner').compareDocumentPosition(warning);
    expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(document.activeElement).toBe(warning);
    await userEvent.click(within(warning).getByRole('button', { name: choice }));
    expect(chosen).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(avatar());
  });
});
