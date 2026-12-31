import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FIRST_PAGES, markOf, pagesCache } from '../lib/pwa/kept-pages';
import { fakeCaches } from '../test/caches';
import {
  dropOlderCopies,
  isKeepable,
  keepFirstPages,
  keepPages,
  publicPagesCache,
  toKeep,
  type Release,
} from './copies';

// 4.8, D3: the copies of pages that the service worker keeps: only a student's, only of its own
// release, whose scripts it has, and none that the student has left behind meanwhile (4.4.9).

const RELEASE: Release = { name: 'r2', files: new Set(['/_next/static/chunks/main.js']) };
const MARK = markOf('student-1');

const page = (file = 'main.js', status = 200) =>
  new Response(`<script src="/_next/static/chunks/${file}"></script>`, { status });

let store: ReturnType<typeof fakeCaches>;
const server = vi.fn<(address: string, init: RequestInit) => Promise<Response>>();

beforeEach(async () => {
  store = fakeCaches();
  await store.fill(MARK);
  vi.stubGlobal('caches', store.caches);
  vi.stubGlobal('fetch', server);
  server.mockImplementation(() => Promise.resolve(page()));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe('4.8 which answers can be kept', () => {
  it('4.8 a page all of whose files the worker has', async () => {
    const answer = page();
    expect(await isKeepable(answer, RELEASE)).toBe(true);
    // The answer itself can still be read.
    expect(await answer.text()).toContain('main.js');
  });

  it('4.8 one that shows a picture too, which the worker doesn’t have', async () => {
    const picture = '<img src="/_next/static/media/classes-light.avif">';
    expect(await isKeepable(new Response((await page().text()) + picture), RELEASE)).toBe(true);
  });

  it('4.8 no page of another release, in its tags or in its data, and no other answer', async () => {
    expect(await isKeepable(page('newer.js'), RELEASE)).toBe(false);
    const inData = '"/_next/static/chunks/main.js",\\"/_next/static/chunks/newer.js\\"';
    expect(await isKeepable(new Response(inData), RELEASE)).toBe(false);
    // A file under another address is not the one that the worker has.
    expect(await isKeepable(page('main.js?dpl=d2'), RELEASE)).toBe(false);
    expect(await isKeepable(new Response('Sign in to the Wi-Fi'), RELEASE)).toBe(false);
  });

  it('4.8 no error and no redirect', async () => {
    expect(await isKeepable(page('main.js', 500), RELEASE)).toBe(false);
    expect(await isKeepable(Response.redirect('https://a.test/sign-in'), RELEASE)).toBe(false);
  });
});

describe('4.8 keeping pages', () => {
  it('4.8 fetches those on the list, each once, without following a redirect', async () => {
    await keepPages(
      ['/app/classes', '/app/classes/id-1', '/app/classes/id-2', '/app/settings/account', '/help'],
      RELEASE,
    );
    expect(store.kept()[pagesCache('r2')]?.sort()).toEqual(['/app/classes', '/app/classes/any']);
    expect(server.mock.calls.map(([address]) => address).sort()).toEqual([
      '/app/classes',
      '/app/classes/any',
    ]);
    expect(server.mock.calls.every(([, init]) => init.redirect === 'manual')).toBe(true);
    await keepPages(['/app/classes'], RELEASE);
    expect(server).toHaveBeenCalledTimes(2);
  });

  it('4.8 a page that cannot be fetched holds up no other, and is asked for again', async () => {
    server.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await keepPages(['/app', '/app/classes'], RELEASE);
    expect(store.kept()[pagesCache('r2')]).toEqual(['/app/classes']);
    await keepPages(['/app', '/app/classes'], RELEASE);
    expect(store.kept()[pagesCache('r2')]?.sort()).toEqual(['/app', '/app/classes']);
  });

  it('4.8 the server is on the next release while this worker still runs: nothing is kept', async () => {
    server.mockImplementation(() => Promise.resolve(page('newer.js')));
    await keepPages(['/app'], RELEASE);
    expect(store.kept()[pagesCache('r2')]).toEqual([]);
  });

  it("4.4.9 keeps nothing without a student's mark", async () => {
    await store.caches.delete(MARK);
    await keepPages(FIRST_PAGES, RELEASE);
    expect(server).not.toHaveBeenCalled();
    expect(store.kept()).toEqual({});
  });

  describe('4.4.9 a page that arrives after the student has signed out', () => {
    const signOut = async () => {
      for (const name of [MARK, pagesCache('r1'), pagesCache('r2')])
        await store.caches.delete(name);
    };

    it('4.4.9 is not kept', async () => {
      server.mockImplementation(async () => {
        await signOut();
        return page();
      });
      await keepPages(['/app'], RELEASE);
      expect(store.kept()).toEqual({});
    });

    it('4.4.9 is not kept either in the cache that the worker opens a moment later', async () => {
      // They sign out just after the worker has seen that there is a student.
      vi.spyOn(store.caches, 'keys').mockImplementationOnce(async () => {
        await signOut();
        return [MARK];
      });
      await keepPages(['/app'], RELEASE);
      expect(server).toHaveBeenCalledTimes(1);
      expect(store.kept()).toEqual({ [pagesCache('r2')]: [] });
    });

    it('4.4.9 is not even asked for by a release that starts at that moment', async () => {
      await store.fill(pagesCache('r1'), ['/app', '/app/tasks']);
      vi.spyOn(store.caches, 'keys').mockImplementationOnce(async () => {
        await signOut();
        return [MARK, pagesCache('r1')];
      });
      await keepFirstPages(RELEASE);
      expect(server).not.toHaveBeenCalled();
      expect(store.kept()).toEqual({ [pagesCache('r1')]: [] });
    });
  });
});

describe('4.8 the fresh answer for a public page', () => {
  const copies = () => store.kept()[publicPagesCache('r2')];
  beforeEach(async () => {
    await store.fill(publicPagesCache('r2'), ['/help', '/terms']);
  });

  it('4.8 is kept for the next time', async () => {
    const answer = page();
    expect(await toKeep('/terms', answer, RELEASE)).toBe(answer);
    expect(copies()).toEqual(['/help', '/terms']);
  });

  it('4.8 of a newer release, or gone: it is not kept, and nobody reads the old one again', async () => {
    expect(await toKeep('/terms', page('newer.js'), RELEASE)).toBeNull();
    expect(copies()).toEqual(['/help']);
    expect(await toKeep('/help', page('main.js', 404), RELEASE)).toBeNull();
    expect(copies()).toEqual([]);
  });

  it('4.8 a server that fails takes no copy away', async () => {
    expect(await toKeep('/terms', page('main.js', 500), RELEASE)).toBeNull();
    expect(copies()).toEqual(['/help', '/terms']);
  });
});

describe('4.8 a new release', () => {
  it('4.8 fetches the first pages as it installs, and those that the last one has kept', async () => {
    await store.fill(pagesCache('r1'), ['/app', '/app/tasks']);
    await keepFirstPages(RELEASE);
    expect(store.kept()[pagesCache('r2')]?.sort()).toEqual([
      '/app',
      '/app/calendar',
      '/app/classes',
      '/app/classes/any',
      '/app/tasks',
      '/app/timetable',
    ]);
    // The last one still answers with its own until this one takes over.
    expect(store.kept()[pagesCache('r1')]).toEqual(['/app', '/app/tasks']);
  });

  it('4.8 drops the older copies once it has taken over, and nothing else', async () => {
    await store.fill(pagesCache('r1'), ['/app']);
    await store.fill(publicPagesCache('r1'), ['/help']);
    await store.fill(pagesCache('r2'), ['/app']);
    await store.fill(publicPagesCache('r2'), ['/help']);
    await store.fill('serwist-precache-v2-https://a.test/', ['/offline']);
    await dropOlderCopies(RELEASE);
    expect(Object.keys(store.kept()).sort()).toEqual(
      [
        MARK,
        pagesCache('r2'),
        publicPagesCache('r2'),
        'serwist-precache-v2-https://a.test/',
      ].sort(),
    );
  });
});
