import { keptAddress } from '../lib/pwa/kept-pages';
import { accessFor, isUnder } from '../lib/routing/access';

// What the service worker does with each request (spec 4.8; ADR-0036 has the table). Only opening
// a page is its business, by its address or by a link. The build's own files and /offline are
// answered from the list that came with the worker, before anything here is asked; every other
// request goes on as if there were no worker: data, sign-in and forms.

export type Way =
  /** The network, for up to 3 seconds; then the kept copy; then /offline. */
  | 'kept page'
  /**
   * What Next.js fetches for a pressed link to such a page: the network, for as long. Then the link
   * opens the page afresh, and so from its copy.
   */
  | 'link to a kept page'
  /** The kept copy at once, and a fresh one for next time; /offline without either. */
  | 'public page'
  /** The network; /offline without one. */
  | 'other page'
  /** As if there were no worker. */
  | 'untouched';

export function wayOf(
  { method, mode, headers }: Pick<Request, 'method' | 'mode' | 'headers'>,
  url: URL,
  origin: string,
): Way {
  if (method !== 'GET' || url.origin !== origin) return 'untouched';
  const { pathname } = url;
  if (mode !== 'navigate') {
    // Not what it fetches ahead, for the links that are in view.
    const isPressed = headers.get('RSC') === '1' && !headers.has('Next-Router-Prefetch');
    return isPressed && keptAddress(pathname) !== null ? 'link to a kept page' : 'untouched';
  }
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
