// What the pages of the app and the service worker (src/sw) tell each other (spec 4.8, ADR-0036).
// The two can be of different releases, so a message never changes its meaning: a new meaning gets a
// new type, and either side ignores what it doesn't know.

/** How long a look for a new release may take. On weak Wi-Fi it may never end (in-time.ts). */
export const LOOK_MS = 10_000;

export type ToWorker =
  /** Keep the pages of these addresses, those on the list (kept-pages.ts). */
  | { type: 'keep'; addresses: readonly string[] }
  /**
   * Whether these files of the build, the page's own, are all of the worker's release: it answers
   * true or false on the port that comes with the question.
   */
  | { type: 'runs'; files: readonly string[] }
  /**
   * Look for a new release: it answers on the port that comes with the question once it has. A page
   * never looks by itself, since it may be left meanwhile (ADR-0036).
   */
  | { type: 'look' }
  /** Take over from the older release now. Serwist listens for this one. */
  | { type: 'SKIP_WAITING' };

/** The connection is back: sync now (4.4.7). */
export interface ToPage {
  type: 'sync';
}

/** Background Sync's name for it (4.4.7). */
export const SYNC_TAG = 'attendo-sync';
