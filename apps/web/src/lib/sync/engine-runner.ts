import { systemClock } from '@attendo/core';
import {
  browserEnvironment,
  createRpcTransport,
  createSyncEngine,
  openSyncDatabase,
  type SyncSnapshot,
} from '@attendo/sync';
import { createSupabaseBrowserClient } from '../supabase/browser';

// Starts the sync engine for the tab that holds the lock (coordinate.ts): the user's own Dexie
// database, sync_push and sync_pull through the browser client with the user's session (4.6),
// and the 4.4.7 triggers. Loaded in a chunk of its own, after the shell.

export async function runEngine(
  userId: string,
  onSnapshot: (snapshot: SyncSnapshot) => void,
): Promise<() => Promise<void>> {
  const db = openSyncDatabase(userId);
  const engine = createSyncEngine({
    db,
    transport: createRpcTransport(createSupabaseBrowserClient()),
    clock: systemClock,
    environment: browserEnvironment(),
  });
  const unsubscribe = engine.subscribe(onSnapshot);
  engine.start();
  onSnapshot(await engine.snapshot());
  return async () => {
    unsubscribe();
    // The packages/sync rule: stop, wait for a run in progress, then close.
    engine.stop();
    await engine.idle();
    db.close();
  };
}
