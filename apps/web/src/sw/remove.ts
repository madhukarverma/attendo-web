// Takes the service worker away from every browser that has it, with all that it keeps: for the day
// a worker does harm that can't wait for its repair (docs/runbooks/incident.md). It has to be served
// at the same address, because a browser that finds nothing there goes on with the worker it has.

declare const self: ServiceWorkerGlobalScope;
export {};

/**
 * Asked to hand over only while the other worker was busy with a page that was still loading,
 * Chromium forgot it: a minute later that one was still there.
 */
const AGAIN_MS = 1000;

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
  setTimeout(() => void self.skipWaiting(), AGAIN_MS);
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      await Promise.all((await caches.keys()).map((name) => caches.delete(name)));
      await self.registration.unregister();
    })(),
  );
});
