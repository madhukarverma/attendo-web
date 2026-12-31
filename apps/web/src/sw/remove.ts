// Takes the service worker away from every browser that has it, with all that it keeps: for the day
// a worker does harm that can't wait for its repair (docs/runbooks/incident.md). It has to be served
// at the same address, because a browser that finds nothing there goes on with the worker it has.

declare const self: ServiceWorkerGlobalScope;
export {};

/**
 * How often it asks to take over, the first time only after this long: a page that is still loading
 * gets the time to finish. What a page asks for at the moment of the hand-over can fail in Chromium,
 * and did in one page out of eight on GitHub's machines when it asked at once. And more than once:
 * asked only while the older worker was busy, Chromium forgot it, and a minute later that one was
 * still there.
 */
const ASKS_EVERY_MS = 3000;

setInterval(() => void self.skipWaiting(), ASKS_EVERY_MS);

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      await Promise.all((await caches.keys()).map((name) => caches.delete(name)));
      await self.registration.unregister();
    })(),
  );
});
