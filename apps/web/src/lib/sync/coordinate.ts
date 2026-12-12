import type { SyncChip, SyncSnapshot } from '@attendo/sync';

// Which tab runs the sync engine (spec 4.4.7, carried from TG6's review). Every open tab of the
// app would otherwise push and pull on its own timers. One tab at a time holds a Web Lock named
// for the user and runs the engine; when it closes, the browser hands the lock to the next tab.
// The running tab shares the chip's state (4.4.8) with the others over a BroadcastChannel, so
// every tab shows the same chip. A browser without Web Locks runs the engine in each tab, which
// stays correct (the server applies each change once), only busier.

/** What a running engine needs from this module: report snapshots, and a way to stop it. */
export type RunEngine = (
  userId: string,
  onSnapshot: (snapshot: SyncSnapshot) => void,
) => Promise<() => Promise<void>>;

type Message = { type: 'hello' } | { type: 'chip'; chip: SyncChip };

interface Channel {
  postMessage(message: Message): void;
  addEventListener(type: 'message', listener: (event: MessageEvent<Message>) => void): void;
  close(): void;
}

/** The part of navigator.locks this uses: an exclusive lock that a waiter can stop waiting for. */
interface LockRequester {
  request(
    name: string,
    options: { signal: AbortSignal },
    callback: () => Promise<void>,
  ): Promise<unknown>;
}

export interface SyncHost {
  /** navigator.locks, or undefined where the browser has none. */
  locks: LockRequester | undefined;
  /** A BroadcastChannel, or null where the browser has none. */
  channel(name: string): Channel | null;
  /** Loads and starts the engine: a chunk of its own, so the shell's first load stays light. */
  runEngine: RunEngine;
}

export function lockName(userId: string): string {
  return `attendo-sync:${userId}`;
}

/** The engine loads in its own chunk, after the shell (PERF-N-003). */
const loadEngine: RunEngine = async (userId, onSnapshot) => {
  const { runEngine } = await import('./engine-runner');
  return runEngine(userId, onSnapshot);
};

function browserHost(): SyncHost {
  return {
    locks: typeof navigator !== 'undefined' && 'locks' in navigator ? navigator.locks : undefined,
    channel: (name) => (typeof BroadcastChannel === 'function' ? new BroadcastChannel(name) : null),
    runEngine: loadEngine,
  };
}

/**
 * Takes part in running sync for this user: leads when it gets the lock, else follows the
 * leader's chip. Returns the cleanup, which stops the engine (or stops waiting for the lock).
 */
export function startSync(
  userId: string,
  onChip: (chip: SyncChip) => void,
  host: SyncHost = browserHost(),
): () => void {
  const channel = host.channel(lockName(userId));
  const abort = new AbortController();
  let leading = false;
  let latest: SyncChip | null = null;
  let release: () => void = () => undefined;

  channel?.addEventListener('message', ({ data }) => {
    if (data.type === 'chip' && !leading) onChip(data.chip);
    if (data.type === 'hello' && leading && latest !== null) {
      channel.postMessage({ type: 'chip', chip: latest });
    }
  });

  async function lead(): Promise<void> {
    leading = true;
    const stop = await host.runEngine(userId, ({ chip }) => {
      latest = chip;
      onChip(chip);
      channel?.postMessage({ type: 'chip', chip });
    });
    // Holds the lock until the cleanup runs.
    await new Promise<void>((resolve) => {
      release = resolve;
      if (abort.signal.aborted) resolve();
    });
    leading = false;
    await stop();
  }

  if (host.locks === undefined) {
    void lead().catch(() => undefined);
  } else {
    host.locks
      .request(lockName(userId), { signal: abort.signal }, lead)
      // An abort while waiting rejects: that's the cleanup, not a failure.
      .catch(() => undefined);
    channel?.postMessage({ type: 'hello' });
  }

  return () => {
    abort.abort();
    release();
    channel?.close();
  };
}
