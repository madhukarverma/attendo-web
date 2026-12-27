import { createSharedCopy, type SyncDatabase } from '@attendo/sync';
import type { QueryClient } from '@tanstack/react-query';
import { persistQueryClient, type PersistedClient } from '@tanstack/react-query-persist-client';
import { followDevice } from './device-read';
import { holdsSession } from './own-session';

// Shared data on this device (spec 4.6, ADR-0008): what the page's queries hold is kept in the
// student's device database, so the next page opens with it, also without a connection. Queries
// refresh it in the background once it is no longer fresh (PERF-N-008), and it stays until the
// student signs out (4.4.9), however old. Loaded after the shell (sync-provider.tsx).

/**
 * One more whenever what a query holds changes shape: a copy of another shape is thrown away. (Not
 * the release: an update can arrive just before a day without a connection.)
 */
const SHAPE = '2';

export interface SharedDataListeners {
  /** The copy has been read, or there is none that can be: queries may ask the server now. */
  onRestored: () => void;
  onError: (error: unknown) => void;
}

/** Fills the page's queries from the device, then keeps the device's copy up to date; the stop. */
export function keepSharedData(
  userId: string,
  queryClient: QueryClient,
  { onRestored, onError }: SharedDataListeners,
): () => void {
  const follow = (db: SyncDatabase) => {
    let live = true;
    // What was under way at the stop has no database left to work with.
    const report = (error: unknown) => {
      if (live) onError(error);
    };
    const copy = createSharedCopy<PersistedClient>(db, report);
    const [unsubscribe, restored] = persistQueryClient({
      queryClient,
      persister: {
        ...copy,
        // Another student may have signed in since: what this page still reads is theirs, not this
        // student's, until it loads again (own-session.ts).
        persistClient(client) {
          if (holdsSession(userId)) copy.persistClient(client);
        },
      },
      maxAge: Infinity,
      buster: SHAPE,
      dehydrateOptions: {
        // Also a query whose last refresh failed: it still holds what came before.
        shouldDehydrateQuery: ({ state }) => state.data !== undefined,
        // Writes to shared data need a connection and never wait (ADR-0008).
        shouldDehydrateMutation: () => false,
      },
    });
    void restored.catch(report).then(() => {
      if (live) onRestored();
    });
    return () => {
      live = false;
      unsubscribe();
      copy.stop();
    };
  };
  return followDevice(userId, follow, (error) => {
    onError(error);
    onRestored();
  });
}
