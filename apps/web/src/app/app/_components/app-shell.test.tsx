// @vitest-environment jsdom
import type { SyncChip, SyncSnapshot } from '@attendo/sync';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The app shell (4.3, 9.6, 9.9, 4.4.8, MOT-U-002): the 5 primary destinations and the sidebar's
// others, the current page marked, Notifications and Settings in the header for phones, the sync
// chip, and the theme and motion mode from the student's choice or the device.

const route = vi.hoisted(() => ({ pathname: '/app' }));
vi.mock('next/navigation', () => ({
  usePathname: () => route.pathname,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('next/link', () => import('../../../test/link'));
vi.mock('next-intl/server', () => import('../../../test/intl'));
const sync = vi.hoisted(() => {
  const holder: { report: (snapshot: SyncSnapshot) => void } = { report: () => undefined };
  return holder;
});
vi.mock('../../../lib/sync/coordinate', () => ({
  startSync: (
    _userId: string,
    { onSnapshot }: { onSnapshot: (snapshot: SyncSnapshot) => void },
  ) => {
    sync.report = onSnapshot;
    return {
      sync: () => undefined,
      changed: () => undefined,
      stop: () => Promise.resolve(),
      signOut: () => Promise.resolve(),
    };
  },
}));
vi.mock('../../../lib/sync/own-session', () => ({ holdsSession: () => true }));
vi.mock('../../../lib/appearance/watch-preferences', () => ({
  watchPreferences: () => () => undefined,
}));

const { AppShell } = await import('./app-shell');
const { shellCopy } = await import('./shell-copy-server');
const copy = await shellCopy();

let reducedMotion = false;
beforeEach(() => {
  reducedMotion = false;
  window.matchMedia = vi.fn((query: string) => ({
    matches: query === '(prefers-reduced-motion: reduce)' && reducedMotion,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.motion;
});

function shell(userId = 'user-1') {
  return (
    <AppShell userId={userId} copy={copy}>
      <main id="main">
        <h1>Page</h1>
      </main>
    </AppShell>
  );
}

function renderShell(pathname = '/app') {
  route.pathname = pathname;
  return render(shell());
}

describe('9.6 the app shell', () => {
  it('9.6 the navigation has the 5 primary destinations, then the sidebar’s six others', () => {
    renderShell();
    const nav = screen.getByRole('navigation', { name: 'Main' });
    const lists = within(nav).getAllByRole('list');
    const [primary, secondary] = [lists[0] ?? nav, lists[1] ?? nav];
    expect(
      within(primary)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Home', 'Classes', 'Tasks', 'Focus', 'Stats']);
    expect(
      within(secondary)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toEqual([
      '/app/groups',
      '/app/calendar',
      '/app/timetable',
      '/app/friends',
      '/app/notifications',
      '/app/settings',
    ]);
  });

  it('A11Y-N-001 marks the current page, and Home only on /app itself', () => {
    renderShell('/app/classes/0194f3a2-7c1e-7d3b-9a4f-2b6c8d0e1f23');
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'Classes' }).getAttribute('aria-current')).toBe(
      'page',
    );
    expect(within(nav).getByRole('link', { name: 'Home' }).hasAttribute('aria-current')).toBe(
      false,
    );
    cleanup();
    renderShell('/app');
    expect(
      within(screen.getByRole('navigation', { name: 'Main' }))
        .getByRole('link', { name: 'Home' })
        .getAttribute('aria-current'),
    ).toBe('page');
  });

  it('9.9 on phones the header links to Notifications and Settings', () => {
    renderShell();
    const header = screen.getByRole('banner');
    expect(within(header).getByRole('link', { name: 'Notifications' }).getAttribute('href')).toBe(
      '/app/notifications',
    );
    expect(within(header).getByRole('link', { name: 'Settings' }).getAttribute('href')).toBe(
      '/app/settings',
    );
    // It comes before the navigation, so the keyboard reaches it first, as the eye does.
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(header.compareDocumentPosition(nav) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(
      within(header).getByRole('link', { name: 'Settings' }).hasAttribute('aria-current'),
    ).toBe(false);
  });

  it('A11Y-N-001 the header marks Settings while a settings page is open', () => {
    renderShell('/app/settings/profile');
    const header = screen.getByRole('banner');
    expect(
      within(header).getByRole('link', { name: 'Settings' }).getAttribute('aria-current'),
    ).toBe('page');
    expect(
      within(header).getByRole('link', { name: 'Notifications' }).hasAttribute('aria-current'),
    ).toBe(false);
  });

  it('4.4.8 the header chip follows sync, and says nothing before the first report', () => {
    renderShell();
    const status = screen.getByRole('status', { name: 'Sync status' });
    expect(status.textContent).toBe('');
    const expected: [SyncChip, string][] = [
      [{ state: 'saved' }, 'Saved'],
      [{ state: 'saving' }, 'Saving…'],
      [{ state: 'offline' }, 'Offline, changes saved on this device'],
      [{ state: 'problem', code: 'SYNC-204' }, 'Sync problem (SYNC-204)'],
    ];
    for (const [chip, text] of expected) {
      act(() => {
        sync.report({ chip, pending: 0, dead: 0, lastError: null });
      });
      expect(status.textContent).toBe(text);
    }
  });

  it('4.4.5 the banner sits under the header, and knows the page', () => {
    renderShell('/app/classes');
    expect(screen.queryByRole('alert')).toBeNull();
    act(() => {
      sync.report({ chip: { state: 'saved' }, pending: 0, dead: 0, lastError: 'SYNC-202' });
    });
    const banner = screen.getByRole('alert');
    expect(within(banner).getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe(
      '/sign-in?next=%2Fapp%2Fclasses',
    );
    const order = screen.getByRole('banner').compareDocumentPosition(banner);
    expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("4.4.9 another student's page starts afresh, with nothing of the first one's", () => {
    const { rerender } = renderShell();
    const status = () => screen.getByRole('status', { name: 'Sync status' }).textContent;
    act(() => {
      sync.report({ chip: { state: 'offline' }, pending: 1, dead: 0, lastError: null });
    });
    expect(status()).toBe('Offline, changes saved on this device');
    // A refresh brought it: the server renders for whoever is signed in now.
    rerender(shell('user-2'));
    expect(status()).toBe('');
  });

  it('MOT-U-002 PERF-N-002 a page fades in after a tab switch, never the first page shown', () => {
    const { container, rerender } = renderShell('/app');
    const wrapper = () => container.querySelector('.app-page');
    expect(wrapper()?.textContent).toBe('Page');
    expect(wrapper()?.classList.contains('app-page--fade')).toBe(false);
    for (const pathname of ['/app/tasks', '/app']) {
      route.pathname = pathname;
      rerender(shell());
      expect(wrapper()?.classList.contains('app-page--fade')).toBe(true);
    }
  });

  it('MOT-U-002 each page sits in its own wrapper; reduced motion turns motion off', () => {
    const { container } = renderShell('/app/tasks');
    const root = container.querySelector('.ui-motion-root');
    expect(root?.getAttribute('data-motion')).toBe('apple');
    expect(container.querySelector('.app-page')?.textContent).toBe('Page');
    cleanup();
    reducedMotion = true;
    renderShell('/app/tasks');
    expect(document.querySelector('.ui-motion-root')?.getAttribute('data-motion')).toBe('none');
  });

  it('SET-F-010 SET-F-030 the stored choice sets the theme and motion on <html> and the shell', () => {
    window.localStorage.setItem(
      'attendo-appearance',
      JSON.stringify({ theme: 'dark', motion: 'none', appleHere: false }),
    );
    const { container } = renderShell('/app/tasks');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.dataset.motion).toBe('none');
    expect(container.querySelector('.ui-motion-root')?.getAttribute('data-motion')).toBe('none');
  });

  it('SET-F-030 Apple picked on this device wins over reduced motion', () => {
    reducedMotion = true;
    window.localStorage.setItem(
      'attendo-appearance',
      JSON.stringify({ theme: 'system', motion: 'apple', appleHere: true }),
    );
    const { container } = renderShell('/app/tasks');
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
    expect(document.documentElement.dataset.motion).toBe('apple');
    expect(container.querySelector('.ui-motion-root')?.getAttribute('data-motion')).toBe('apple');
  });
});
