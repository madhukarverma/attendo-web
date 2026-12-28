import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeCaches } from '../../test/caches';
import { FIRST_PAGES, markOf, pagesCache } from './kept-pages';
import { openOffline } from './open-offline';

// 4.8, 4.4.9: what a page of the app does to open without a connection: whose copies these are,
// then the service worker, then which pages it keeps.

const holdsSession = vi.hoisted(() => vi.fn<(userId: string) => boolean>());
vi.mock('../sync/own-session', () => ({ holdsSession }));
vi.mock('../sentry/report-lazily', () => ({ reportLazily: vi.fn() }));

const ASHA = 'asha';
const RAVI = 'ravi';
let store: ReturnType<typeof fakeCaches>;
const active = { postMessage: vi.fn() };
const serviceWorker = {
  register: vi.fn(() => Promise.resolve()),
  ready: Promise.resolve<{ active: typeof active; waiting: typeof active | null }>({
    active,
    waiting: null,
  }),
};

beforeEach(() => {
  store = fakeCaches();
  vi.stubGlobal('caches', store.caches);
  vi.stubGlobal('window', { caches: store.caches });
  vi.stubGlobal('navigator', { serviceWorker });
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
      return Promise.resolve();
    });
    await openOffline(ASHA, '/app/tasks');
    // The browser asks the server for the worker itself, never its own cache.
    expect(serviceWorker.register).toHaveBeenCalledExactlyOnceWith('/sw.js', {
      updateViaCache: 'none',
    });
    expect(active.postMessage).toHaveBeenCalledExactlyOnceWith(asked);
  });

  it('4.8 the next page asks again and leaves the copies there', async () => {
    await store.fill(markOf(ASHA));
    await store.fill(pagesCache('r1'), ['/app']);
    await openOffline(ASHA, '/app/tasks');
    expect(store.log).toEqual([]);
    expect(active.postMessage).toHaveBeenCalledTimes(1);
  });

  it('4.8 a worker that waits to take over keeps this page too', async () => {
    const waiting = { postMessage: vi.fn() };
    vi.stubGlobal('navigator', {
      serviceWorker: { ...serviceWorker, ready: Promise.resolve({ active, waiting }) },
    });
    await openOffline(ASHA, '/app/tasks');
    expect(waiting.postMessage).toHaveBeenCalledExactlyOnceWith(asked);
  });

  it("4.4.9 another student's copies go first: their session ended without a sign-out", async () => {
    await store.fill(markOf(ASHA));
    await store.fill(pagesCache('r1'), ['/app']);
    await openOffline(RAVI, '/app');
    expect(store.kept()).toEqual({ [markOf(RAVI)]: [] });
  });

  it("4.4.9 nothing starts, or is kept, for a page whose student this isn't, or who is signing out", async () => {
    holdsSession.mockReturnValue(false);
    await openOffline(ASHA, '/app');
    expect(store.kept()).toEqual({});
    expect(serviceWorker.register).not.toHaveBeenCalled();
    expect(active.postMessage).not.toHaveBeenCalled();
  });

  it('4.8 a browser without service workers goes on without', async () => {
    vi.stubGlobal('navigator', {});
    await expect(openOffline(ASHA, '/app')).resolves.toBeUndefined();
    expect(store.kept()).toEqual({});
  });
});
