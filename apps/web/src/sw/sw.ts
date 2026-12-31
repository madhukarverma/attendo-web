import {
  NetworkOnly,
  Serwist,
  StaleWhileRevalidate,
  type PrecacheEntry,
  type RouteMatchCallback,
} from 'serwist';
import { keptAddress, pagesCache } from '../lib/pwa/kept-pages';
import { SYNC_TAG, type ToWorker } from '../lib/pwa/messages';
import {
  dropOlderCopies,
  keepFirstPages,
  keepPages,
  publicPagesCache,
  toKeep,
  type Release,
} from './copies';
import { createNetworkOr } from './network';
import { askToSync, compare, look } from './open-pages';
import { wayOf, type Way } from './requests';

// The service worker (spec 4.8, ADR-0036), which `next build` makes with the app
// (serwist.config.ts): it puts a list of files in place of `self.__SW_MANIFEST`, the build's
// scripts, styles, fonts and icons, and /offline. All of them are fetched when the worker installs,
// with the app's first pages. A new version waits until no page of an older one is open, or until a
// student says "Reload" (new-release.ts); it never reloads a page by itself.

declare const self: ServiceWorkerGlobalScope & { __SW_MANIFEST: PrecacheEntry[] };

const manifest = self.__SW_MANIFEST;
const release: Release = {
  // Each build gives /offline another revision.
  name: manifest.find(({ url }) => url === '/offline')?.revision ?? '',
  files: new Set(manifest.map(({ url }) => url)),
};

function goes(way: Way): RouteMatchCallback {
  return ({ request, url }) => wayOf(request, url, self.location.origin) === way;
}

const networkOr = createNetworkOr();

/** The copy of the app's page at this address, if one is kept. */
function keptCopy({ pathname }: URL): Promise<Response | undefined> {
  return caches.match(keptAddress(pathname) ?? pathname, { cacheName: pagesCache(release.name) });
}

const serwist = new Serwist({
  precacheEntries: manifest,
  // The page that started it is answered from now on, not from its next load.
  clientsClaim: true,
  runtimeCaching: [
    {
      matcher: goes('kept page'),
      // Only keepPages keeps them: what the student opens may have more in it, for `?welcome=1`, say.
      handler: ({ request, url }) => networkOr(request, () => keptCopy(url)).catch(offlinePage),
    },
    {
      matcher: goes('link to a kept page'),
      // Next.js opens a page afresh when it gets an answer that it doesn't know, or none.
      handler: ({ request, url }) =>
        networkOr(request, async () => (await keptCopy(url)) && new Response()).catch(
          () => new Response(),
        ),
    },
    {
      matcher: goes('public page'),
      handler: new StaleWhileRevalidate({
        cacheName: publicPagesCache(release.name),
        plugins: [
          {
            cacheKeyWillBeUsed: ({ request }) => Promise.resolve(new URL(request.url).pathname),
            cacheWillUpdate: ({ request, response }) =>
              toKeep(new URL(request.url).pathname, response, release),
          },
        ],
      }),
    },
    { matcher: goes('other page'), handler: new NetworkOnly() },
  ],
  fallbacks: { entries: [{ url: '/offline', matcher: () => true }] },
});

async function offlinePage(): Promise<Response> {
  return (await serwist.matchPrecache('/offline')) ?? Response.error();
}

self.addEventListener('install', (event) => {
  event.waitUntil(keepFirstPages(release));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(dropOlderCopies(release));
});

self.addEventListener('message', (event) => {
  const message = event.data as ToWorker | null;
  if (message?.type === 'keep') event.waitUntil(keepPages(message.addresses, release));
  if (message?.type === 'runs') event.waitUntil(compare(message.files, release, event, self));
  if (message?.type === 'look') event.waitUntil(look(event, self.registration));
});

/** Background Sync's event, which only Chrome and Edge have, and TypeScript doesn't know. */
interface SyncEvent extends ExtendableEvent {
  readonly tag: string;
}
self.addEventListener('sync', (event) => {
  const { tag } = event as SyncEvent;
  if (tag === SYNC_TAG) (event as SyncEvent).waitUntil(askToSync(self.clients));
});
serwist.addEventListeners();
