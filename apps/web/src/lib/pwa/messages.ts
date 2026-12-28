// What the pages of the app and the service worker (src/sw) tell each other (spec 4.8, ADR-0036).

export type ToWorker =
  /** Keep the pages of these addresses, those on the list (kept-pages.ts). */
  | { type: 'keep'; addresses: readonly string[] }
  /**
   * Whether these files of the build, the page's own, are all of the worker's release: it answers
   * true or false on the port that comes with the question.
   */
  | { type: 'runs'; files: readonly string[] }
  /** Take over from the older release now. Serwist listens for this one. */
  | { type: 'SKIP_WAITING' };

/** The connection is back: sync now (4.4.7). */
export interface ToPage {
  type: 'sync';
}

/** Background Sync's name for it (4.4.7). */
export const SYNC_TAG = 'attendo-sync';
