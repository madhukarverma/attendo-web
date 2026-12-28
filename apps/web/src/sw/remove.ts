// Takes the service worker away from every browser that has it, with all that it keeps: for the day
// a worker does harm that can't wait for its repair (docs/runbooks/incident.md). It has to be served
// at the same address, because a browser that finds nothing there goes on with the worker it has.

declare const self: ServiceWorkerGlobalScope;
export {};

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      await Promise.all((await caches.keys()).map((name) => caches.delete(name)));
      await self.registration.unregister();
    })(),
  );
});
