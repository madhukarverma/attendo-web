import { systemClock } from '@attendo/core';
import {
  browserEnvironment,
  createRpcTransport,
  createSyncEngine,
  openSyncDatabase,
  type SyncSnapshot,
} from '@attendo/sync';
import { createSupabaseBrowserClient } from '../supabase/browser';
import type { RunningEngine } from './coordinate';

// Starts the sync engine for the tab that holds the lock (coordinate.ts): the user's own Dexie
// database, sync_push and sync_pull through the browser client with the user's session (4.6),
// and the 4.4.7 triggers. Loaded in a chunk of its own, after the shell.

export async function runEngine(
  userId: string,
  onSnapshot: (snapshot: SyncSnapshot) => void,
): Promise<RunningEngine> {
  const db = openSyncDatabase(userId);
  const engine = createSyncEngine({
    db,
    transport: createRpcTransport(createSupabaseBrowserClient()),
    clock: systemClock,
    environment: browserEnvironment(),
  });
  const unsubscribe = engine.subscribe(onSnapshot);
  async function stop(): Promise<void> {
    unsubscribe();
    // The packages/sync rule: stop, wait for a run in progress, then close.
    engine.stop();
    await engine.idle();
    db.close();
  }
  engine.start();
  try {
    onSnapshot(await engine.snapshot());
  } catch (error) {
    // Whoever started it can't stop an engine it never got back, so stop it here.
    await stop();
    throw error;
  }
  return { stop, sync: () => engine.sync() };
}
