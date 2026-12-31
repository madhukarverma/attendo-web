import { holdsSession } from '../sync/own-session';
import { forgetPages } from './forget-pages';
import { FIRST_PAGES, markOf } from './kept-pages';
import type { ToWorker } from './messages';
import { watchReleases, type TellOfRelease } from './new-release';

// The page's part in opening without a connection (spec 4.8, ADR-0036), loaded once a page of the
// app is idle: it starts the service worker, which keeps the build's files, and has it keep the
// app's first pages and the one shown now, for this student alone. From then on it also looks out
// for new releases.

export async function openOffline(
  userId: string,
  pathname: string,
  tellOfRelease: TellOfRelease,
): Promise<void> {
  if (!('serviceWorker' in navigator)) return;
  const mark = markOf(userId);
  const marked = await caches.has(mark);
  // The copies may be those of a student whose session ended without a sign-out.
  if (!marked) await forgetPages();
  // Not for a student who is signing out, or whose page this isn't.
  if (!holdsSession(userId)) return;
  if (!marked) await caches.open(mark);
  const { serviceWorker } = navigator;
  // To register waits, in Safari, until the browser has looked for a new release (ADR-0036).
  const registration =
    (await serviceWorker.getRegistration()) ??
    (await serviceWorker.register('/sw.js', { updateViaCache: 'none' }));
  watchReleases(registration, tellOfRelease);
  // As it starts it fetches the first pages by itself: asked for again here, they are there then,
  // unless the connection failed, or another student signed in.
  const { active, waiting } = await serviceWorker.ready;
  const message: ToWorker = { type: 'keep', addresses: [...FIRST_PAGES, pathname] };
  for (const worker of [active, waiting]) worker?.postMessage(message);
  // An installed app asks the browser not to clear what it keeps when the device is short of space.
  if (window.matchMedia('(display-mode: standalone)').matches) await navigator.storage.persist();
}
