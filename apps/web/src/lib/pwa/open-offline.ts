import { holdsSession } from '../sync/own-session';
import { forgetPages } from './forget-pages';
import { FIRST_PAGES, markOf, type KeepMessage } from './kept-pages';

// The page's part in opening without a connection (spec 4.8, ADR-0036), loaded once a page of the
// app is idle: it starts the service worker, which keeps the build's files, and has it keep the
// app's first pages and the one shown now, for this student alone.

export async function openOffline(userId: string, pathname: string): Promise<void> {
  if (!('serviceWorker' in navigator)) return;
  const mark = markOf(userId);
  const marked = await caches.has(mark);
  // The copies may be those of a student whose session ended without a sign-out.
  if (!marked) await forgetPages();
  // Not for a student who is signing out, or whose page this isn't.
  if (!holdsSession(userId)) return;
  if (!marked) await caches.open(mark);
  await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
  // As it starts it fetches the first pages by itself: asked for again here, they are there then,
  // unless the connection failed, or another student signed in.
  const { active, waiting } = await navigator.serviceWorker.ready;
  const message: KeepMessage = { type: 'keep', addresses: [...FIRST_PAGES, pathname] };
  for (const worker of [active, waiting]) worker?.postMessage(message);
}
