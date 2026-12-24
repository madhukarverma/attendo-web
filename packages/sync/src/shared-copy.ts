// The last copy of shared data (spec 4.6, ADR-0008): TanStack Query's cache, kept as one value in
// the student's device database, so it opens without a connection and signing out deletes it with
// the rest (4.4.9). The app hands this to @tanstack/react-query-persist-client as its persister
// (3.3). That client saves at every change of the cache, and opening one page brings many, so the
// copy is written a second after the first of them, with the last. Tabs share the one copy: each
// writes what it holds, and the last one stays.
import type { SyncDatabase } from './db';

/** Changes of the cache wait this long for more. */
export const SHARED_COPY_DELAY_MS = 1_000;

/** The copy's key: there is only one. */
const KEY = 'queries';

/** The persist client's `Persister`, with a stop. */
export interface SharedCopy<T> {
  persistClient(client: T): void;
  /** Undefined without a copy. */
  restoreClient(): Promise<T | undefined>;
  removeClient(): Promise<void>;
  /** Writes nothing more; what still waited is dropped. */
  stop(): void;
}

export function createSharedCopy<T>(
  db: SyncDatabase,
  onError: (error: unknown) => void,
): SharedCopy<T> {
  let waiting: T | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;

  function write(): void {
    timer = undefined;
    db.shared.put({ key: KEY, value: waiting }).catch(onError);
  }

  return {
    persistClient(client) {
      waiting = client;
      if (!stopped) timer ??= setTimeout(write, SHARED_COPY_DELAY_MS);
    },
    async restoreClient() {
      const kept = await db.shared.get(KEY);
      return kept?.value as T | undefined;
    },
    async removeClient() {
      await db.shared.delete(KEY);
    },
    stop() {
      stopped = true;
      clearTimeout(timer);
    },
  };
}
