import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeCaches } from '../../test/caches';
import { FIRST_PAGES, markOf, pagesCache } from './kept-pages';
import { openOffline } from './open-offline';

// 4.8, 4.4.9: what a page of the app does to open without a connection: whose copies these are,
// then the service worker, then which pages it keeps. Its watch over new releases is in
// new-release.test.ts.

const holdsSession = vi.hoisted(() => vi.fn<(userId: string) => boolean>());
vi.mock('../sync/own-session', () => ({ holdsSession }));
vi.mock('../sentry/report-lazily', () => ({ reportLazily: vi.fn() }));
const watchReleases = vi.hoisted(() => vi.fn());
vi.mock('./new-release', () => ({ watchReleases }));

const ASHA = 'asha';
const RAVI = 'ravi';
let store: ReturnType<typeof fakeCaches>;
const active = { postMessage: vi.fn() };
const registration = { name: 'the registration' };
const serviceWorker = {
  getRegistration: vi.fn<() => Promise<typeof registration | undefined>>(),
  register: vi.fn(() => Promise.resolve(registration)),
  ready: Promise.resolve<{ active: typeof active; waiting: typeof active | null }>({
    active,
    waiting: null,
  }),
};
const storage = { persist: vi.fn(() => Promise.resolve(true)) };
/** Opened from the home screen, or in a tab of the browser. */
let installed: boolean;
const tell = vi.fn();
const open = (userId: string, pathname: string) => openOffline(userId, pathname, tell);

beforeEach(() => {
  store = fakeCaches();
  vi.stubGlobal('caches', store.caches);
  installed = false;
  const matchMedia = (query: string) => ({
    matches: installed && query === '(display-mode: standalone)',
  });
  vi.stubGlobal('window', { caches: store.caches, matchMedia });
  vi.stubGlobal('navigator', { serviceWorker, storage });
  serviceWorker.getRegistration.mockResolvedValue(undefined);
  holdsSession.mockReturnValue(true);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const asked = { type: 'keep', addresses: [...FIRST_PAGES, '/app/tasks'] };

describe('4.8 opening without a connection from now on', () => {
  it('4.8 marks whose the copies are, starts the worker and has it keep the first pages and this one', async () => {
    serviceWorker.register.mockImplementationOnce(() => {
      // The worker keeps nothing without it, also while it installs.
      expect(Object.keys(store.kept())).toEqual([markOf(ASHA)]);
      return Promise.resolve(registration);
    });
    await open(ASHA, '/app/tasks');
    // The browser asks the server for the worker itself, never its own cache.
    expect(serviceWorker.register).toHaveBeenCalledExactlyOnceWith('/sw.js', {
      updateViaCache: 'none',
    });
    expect(active.postMessage).toHaveBeenCalledExactlyOnceWith(asked);
    // And from now on the page hears of a new version (clarification o).
    expect(watchReleases).toHaveBeenCalledExactlyOnceWith(registration, tell);
  });

  it('4.8 the next page asks again, leaves the copies there and waits for no look for a new version', async () => {
    await store.fill(markOf(ASHA));
    await store.fill(pagesCache('r1'), ['/app']);
    serviceWorker.getRegistration.mockResolvedValue(registration);
    await open(ASHA, '/app/tasks');
    expect(store.log).toEqual([]);
    expect(active.postMessage).toHaveBeenCalledExactlyOnceWith(asked);
    expect(watchReleases).toHaveBeenCalledExactlyOnceWith(registration, tell);
    // In Safari it would answer once the browser has looked (ADR-0036).
    expect(serviceWorker.register).not.toHaveBeenCalled();
  });

  it('4.8 a worker that waits to take over keeps this page too', async () => {
    const waiting = { postMessage: vi.fn() };
    vi.stubGlobal('navigator', {
      serviceWorker: { ...serviceWorker, ready: Promise.resolve({ active, waiting }) },
      storage,
    });
    await open(ASHA, '/app/tasks');
    expect(waiting.postMessage).toHaveBeenCalledExactlyOnceWith(asked);
  });

  it("4.4.9 another student's copies go first: their session ended without a sign-out", async () => {
    await store.fill(markOf(ASHA));
    await store.fill(pagesCache('r1'), ['/app']);
    await open(RAVI, '/app');
    expect(store.kept()).toEqual({ [markOf(RAVI)]: [] });
  });

  it("4.4.9 nothing starts, or is kept, for a page whose student this isn't, or who is signing out", async () => {
    holdsSession.mockReturnValue(false);
    await open(ASHA, '/app');
    expect(store.kept()).toEqual({});
    expect(serviceWorker.register).not.toHaveBeenCalled();
    expect(active.postMessage).not.toHaveBeenCalled();
  });

  it('4.8 the installed app asks the browser not to clear what it keeps, a tab does not', async () => {
    await open(ASHA, '/app');
    expect(storage.persist).not.toHaveBeenCalled();
    installed = true;
    await open(ASHA, '/app');
    expect(storage.persist).toHaveBeenCalledTimes(1);
  });

  it('4.8 a browser without service workers goes on without', async () => {
    vi.stubGlobal('navigator', {});
    await expect(open(ASHA, '/app')).resolves.toBeUndefined();
    expect(store.kept()).toEqual({});
  });
});
