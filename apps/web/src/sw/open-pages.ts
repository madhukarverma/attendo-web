import { inTime } from '../lib/in-time';
import { LOOK_MS, type ToPage } from '../lib/pwa/messages';
import { isUnder } from '../lib/routing/access';
import type { Release } from './copies';

// What the service worker and the Attendo pages that are open tell each other, beyond which pages
// it keeps (spec 4.8, ADR-0036).

type Pages = Pick<Clients, 'matchAll'>;

/**
 * How long a page that has just been left may still count as open. The older worker is busy with the
 * page that follows it until then. Asked to hand over meanwhile, Chromium didn't always do so:
 * 8 seconds later the older worker was still there.
 */
const GONE_MS = 1000;

/** Whether no page of the site is open but the one with this ID, whichever workers answer them. */
async function isAlone(id: string, pages: Pages): Promise<boolean> {
  await new Promise((gone) => setTimeout(gone, GONE_MS));
  const open = await pages.matchAll({ type: 'window', includeUncontrolled: true });
  return open.every((page) => page.id === id);
}

/**
 * Tells a page whether it is of this release: whether these files of the build, its own, are. One
 * that was opened since the release is, because pages come from the network first. If no other page
 * is open then, there is none of an older release, and this worker takes over: it has nothing to
 * wait for.
 */
export async function compare(
  files: readonly string[],
  release: Release,
  { ports: [port], source: page }: Pick<ExtendableMessageEvent, 'ports' | 'source'>,
  worker: { clients: Pages; skipWaiting: () => Promise<void> },
): Promise<void> {
  const same = files.every((file) => release.files.has(file));
  port?.postMessage(same);
  if (!same || page === null || !('id' in page)) return;
  if (await isAlone(page.id, worker.clients)) await worker.skipWaiting();
}

/**
 * Looks for a new release, and tells the page that asked once it has. When a page looks by itself
 * and is left before its turn comes, Safari does nothing more with the registration (ADR-0036).
 */
export async function look(
  { ports: [port] }: Pick<ExtendableMessageEvent, 'ports'>,
  registration: Pick<ServiceWorkerRegistration, 'update'>,
): Promise<void> {
  // Without a connection there is none to be had. While this one is busy no other can take over.
  await inTime(registration.update(), LOOK_MS).catch(() => undefined);
  port?.postMessage(true);
}

/**
 * 4.4.7: has a page of the app sync, the one that was looked at last. The session stays with the
 * pages: with none open, the marks go up when the app is opened next (Stage 2 D4).
 */
export async function askToSync(pages: Pages): Promise<void> {
  const open = await pages.matchAll({ type: 'window' });
  const message: ToPage = { type: 'sync' };
  open.find(({ url }) => isUnder(new URL(url).pathname, '/app'))?.postMessage(message);
}
