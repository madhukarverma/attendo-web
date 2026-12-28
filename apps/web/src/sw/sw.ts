import {
  NetworkFirst,
  NetworkOnly,
  Serwist,
  StaleWhileRevalidate,
  type PrecacheEntry,
  type RouteMatchCallback,
} from 'serwist';
import { keptAddress, pagesCache, type KeepMessage } from '../lib/pwa/kept-pages';
import {
  dropOlderCopies,
  isKeepable,
  keepFirstPages,
  keepPages,
  publicPagesCache,
  type Release,
} from './copies';
import { wayOf, type Way } from './requests';

// The service worker (spec 4.8, ADR-0036), built after the app by `serwist build`
// (serwist.config.js), which puts its list of files in place of `self.__SW_MANIFEST`: the build's
// scripts, styles, fonts and icons, and /offline. All of them are fetched when it installs, with
// the app's first pages. A new version waits until no Attendo page is open, or until a student
// says "Reload"; it never reloads a page by itself.

declare const self: ServiceWorkerGlobalScope & { __SW_MANIFEST: PrecacheEntry[] };

const manifest = self.__SW_MANIFEST;
const release: Release = {
  // The offline page names the build it comes from, so its revision is another one each time.
  name: manifest.find(({ url }) => url === '/offline')?.revision ?? '',
  files: new Set(manifest.map(({ url }) => url)),
};

/** 4.8: how long the network may take before a kept copy stands in. */
const NETWORK_SECONDS = 3;

function goes(way: Way): RouteMatchCallback {
  return ({ request, url }) => wayOf(request, url, self.location.origin) === way;
}

const serwist = new Serwist({
  precacheEntries: manifest,
  // The page that started it is answered from now on, not from its next load.
  clientsClaim: true,
  runtimeCaching: [
    {
      matcher: goes('kept page'),
      handler: new NetworkFirst({
        cacheName: pagesCache(release.name),
        networkTimeoutSeconds: NETWORK_SECONDS,
        plugins: [
          {
            cacheKeyWillBeUsed: ({ request }) =>
              Promise.resolve(keptAddress(new URL(request.url).pathname) ?? request),
            // keepPages alone keeps them: what the student opens may have more in it, for
            // `?welcome=1`, say.
            cacheWillUpdate: () => Promise.resolve(null),
          },
        ],
      }),
    },
    {
      matcher: goes('public page'),
      handler: new StaleWhileRevalidate({
        cacheName: publicPagesCache(release.name),
        plugins: [
          {
            cacheKeyWillBeUsed: ({ request }) => Promise.resolve(new URL(request.url).pathname),
            cacheWillUpdate: async ({ response }) =>
              (await isKeepable(response, release)) ? response : null,
          },
        ],
      }),
    },
    { matcher: goes('other page'), handler: new NetworkOnly() },
  ],
  fallbacks: { entries: [{ url: '/offline', matcher: () => true }] },
});

self.addEventListener('install', (event) => {
  event.waitUntil(keepFirstPages(release));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(dropOlderCopies(release));
});
self.addEventListener('message', (event) => {
  const message = event.data as KeepMessage | null;
  if (message?.type === 'keep') event.waitUntil(keepPages(message.addresses, release));
});
serwist.addEventListeners();
