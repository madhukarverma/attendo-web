import { keptAddress } from '../lib/pwa/kept-pages';
import { accessFor, isUnder } from '../lib/routing/access';

// What the service worker does with each request (spec 4.8; ADR-0036 has the table). Only opening
// a page is its business. The build's own files and /offline are answered from the list that came
// with the worker, before anything here is asked; every other request goes on as if there were no
// worker: data, sign-in, forms, and what Next.js fetches for a link (without a connection it opens
// the link's page afresh instead, which is answered here).

export type Way =
  /** The network, for up to 3 seconds; then the kept copy; then /offline. */
  | 'kept page'
  /** The kept copy at once, and a fresh one for next time; /offline without either. */
  | 'public page'
  /** The network; /offline without one. */
  | 'other page'
  /** As if there were no worker. */
  | 'untouched';

export function wayOf(
  { method, mode }: Pick<Request, 'method' | 'mode'>,
  url: URL,
  origin: string,
): Way {
  if (method !== 'GET' || mode !== 'navigate' || url.origin !== origin) return 'untouched';
  const { pathname } = url;
  // A link in an email leads to /auth and works once, and the console is never on a device.
  if (['/api', '/auth', '/console'].some((root) => isUnder(pathname, root))) return 'untouched';
  switch (accessFor(pathname)) {
    case 'public':
      return 'public page';
    case 'app':
      return keptAddress(pathname) === null ? 'other page' : 'kept page';
    default:
      return 'other page';
  }
}
