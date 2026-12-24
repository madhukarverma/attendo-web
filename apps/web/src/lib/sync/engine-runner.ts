import type { SyncSnapshot } from '@attendo/sync';
import type { RunningEngine } from './coordinate';
import { closeDevice, openDevice } from './device-write';

// Starts the sync engine for the tab that holds the lock (coordinate.ts): the user's own device
// database and engine (openDevice), and the 4.4.7 triggers. Loaded in a chunk of its own, after
// the shell.

export async function runEngine(
  userId: string,
  onSnapshot: (snapshot: SyncSnapshot) => void,
): Promise<RunningEngine> {
  const device = openDevice(userId);
  const { engine } = device;
  const unsubscribe = engine.subscribe(onSnapshot);
  async function stop(): Promise<void> {
    unsubscribe();
    await closeDevice(device);
  }
  engine.start();
  try {
    onSnapshot(await engine.snapshot());
  } catch (error) {
    // Whoever started it can't stop an engine it never got back, so stop it here.
    await stop();
    throw error;
  }
  return { stop, sync: () => engine.sync(), changed: () => engine.changed() };
}
