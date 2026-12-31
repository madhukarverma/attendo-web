import { systemClock } from '@attendo/core';
import type { ToWorker } from './messages';

// Another release of the site while a page is open (spec 4.8, ADR-0036). Its worker installs beside
// the running one and waits. A page that was opened since is of that release already, because pages
// come from the network first: it has nothing to be told. Any other one, such as a tab that has
// been open since last week, is told that a new version is ready, and nothing reloads by itself.

const HOUR_MS = 60 * 60 * 1000;
/** How long the older worker may take to finish what it's at, once the student has said "Reload". */
const HANDOVER_MS = 2000;

/** Tells the student, and has what "Reload" does. */
export type TellOfRelease = (reload: () => void) => void;

/** The build's files that this page has loaded. */
function ownFiles(): string[] {
  const scripts = Array.from(document.scripts, ({ src }) => src);
  const styles = Array.from(document.styleSheets, ({ href }) => href ?? '');
  return [...scripts, ...styles]
    .filter((address) => address !== '')
    .map((address) => new URL(address).pathname)
    .filter((path) => path.startsWith('/_next/static/'));
}

function isOfRelease(worker: ServiceWorker): Promise<boolean> {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = ({ data }: MessageEvent<boolean>) => {
      port1.close();
      resolve(data);
    };
    const question: ToWorker = { type: 'runs', files: ownFiles() };
    worker.postMessage(question, [port2]);
  });
}

/**
 * Has the new release answer from now on, then loads this tab again (clarification o): without a
 * connection the page has to come from the copies that the new one has.
 */
async function reloadInto(worker: ServiceWorker): Promise<void> {
  // Another tab may have said so before, or a yet newer release taken its place.
  if (worker.state === 'installed') {
    await new Promise<unknown>((handedOver) => {
      worker.addEventListener('statechange', handedOver, { once: true });
      window.setTimeout(handedOver, HANDOVER_MS);
      const message: ToWorker = { type: 'SKIP_WAITING' };
      worker.postMessage(message);
    });
  }
  window.location.reload();
}

const watched = new WeakSet<ServiceWorkerRegistration>();

/** From now on calls `tell` for each release that waits while this page is of an older one. */
export function watchReleases(registration: ServiceWorkerRegistration, tell: TellOfRelease): void {
  if (watched.has(registration)) return;
  watched.add(registration);

  let newest: ServiceWorker | null = null;
  const follow = (worker: ServiceWorker | null, isNewer = () => Promise.resolve(true)) => {
    if (worker === null || worker === newest) return;
    newest = worker;
    const ask = async () => {
      if (worker.state !== 'installed') return;
      if ((await isOfRelease(worker)) || !(await isNewer())) return;
      tell(() => void reloadInto(worker));
    };
    void ask();
    // What is still installing has one more change until then.
    worker.addEventListener('statechange', () => void ask(), { once: true });
  };
  registration.addEventListener('updatefound', () => {
    follow(registration.installing);
  });

  // The browser looks for a new release when a page opens, and the page must not: Safari would do
  // nothing more with the worker if the page were left before its turn came (ADR-0036).
  const { active, installing, waiting } = registration;
  // The first worker on a device is of the page's own release. A later one that was there before the
  // page is newer than the page only if that came from its copy, and so is of the active worker's
  // release. A page of neither came from the server: its release is a yet newer one, which the
  // browser is about to find.
  if (active !== null) follow(installing ?? waiting, () => isOfRelease(active));

  // A tab that stays open looks when the student comes back to it.
  let looked = systemClock.now().getTime();
  const look = async () => {
    looked = systemClock.now().getTime();
    // Without a connection there is none to be had, but one may have come before.
    await registration.update().catch(() => undefined);
    follow(registration.installing ?? registration.waiting);
  };
  document.addEventListener('visibilitychange', () => {
    const due = systemClock.now().getTime() - looked >= HOUR_MS;
    if (document.visibilityState === 'visible' && due) void look();
  });
}
