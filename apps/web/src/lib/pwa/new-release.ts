import { systemClock } from '@attendo/core';
import { inTime } from '../in-time';
import { LOOK_MS, type ToWorker } from './messages';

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

/** What the worker answers. */
function ask(worker: ServiceWorker, question: ToWorker): Promise<boolean> {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = ({ data }: MessageEvent<boolean>) => {
      port1.close();
      resolve(data);
    };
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

  let looked = systemClock.now().getTime();
  /** Has the active worker look for a new release: a page may be left meanwhile (ADR-0036). */
  const look = async () => {
    looked = systemClock.now().getTime();
    const { active } = registration;
    // The browser may end the worker meanwhile, and then nobody answers.
    if (active) await inTime(ask(active, { type: 'look' }), LOOK_MS).catch(() => undefined);
  };

  let newest: ServiceWorker | null = null;
  const follow = (worker: ServiceWorker | null, first = () => Promise.resolve()) => {
    if (worker === null || worker === newest) return;
    newest = worker;
    const compare = async () => {
      if (worker.state !== 'installed') return;
      if (await ask(worker, { type: 'runs', files: ownFiles() })) return;
      await first();
      // Another one that has been found meanwhile is compared by itself.
      if (worker === newest && registration.installing === null) {
        tell(() => void reloadInto(worker));
      }
    };
    void compare();
    // Until it is installed it may change more than once: Chromium can show a page a worker that is
    // only parsed yet, when the look is answered before the page hears of the find.
    worker.addEventListener('statechange', () => void compare());
  };
  registration.addEventListener('updatefound', () => {
    follow(registration.installing);
  });

  // The browser looks for a new release whenever a page opens. One that was there before may not be
  // the site's any more, after yet another or when it has been taken back, and a page that came from
  // the server is of the one that is: so it is told only after a look. The first worker on a device
  // is of the page's own release.
  const { active, installing, waiting } = registration;
  if (active !== null) follow(installing ?? waiting, look);

  // A tab that stays open has it looked for when the student comes back to it.
  document.addEventListener('visibilitychange', () => {
    const due = systemClock.now().getTime() - looked >= HOUR_MS;
    if (document.visibilityState !== 'visible' || !due) return;
    void look().then(() => {
      follow(registration.installing ?? registration.waiting);
    });
  });
}
