import type { SyncChip, SyncSnapshot } from '@attendo/sync';

// Which tab runs the sync engine (spec 4.4.7, carried from TG6's review). Every open tab of the
// app would otherwise push and pull on its own timers. One tab at a time holds a Web Lock named
// for the user and runs the engine; when it closes, the browser hands the lock to the next tab.
// The tabs talk over a BroadcastChannel of the same name, and only about sync, never rows: the
// leader shares the chip's state (4.4.8), and the others ask it to sync on their own focus,
// return to view, `online`, and every 60 seconds while they are visible, so the tab a student is
// using syncs on 4.4.7's triggers even when the leading tab sits in the background. A browser
// without Web Locks runs the engine in each tab, which stays correct (the server applies each
// change once), only busier.

/** 4.4.7: a visible tab syncs this often (the engine's own SYNC_INTERVAL_MS). */
export const FOLLOWER_INTERVAL_MS = 60_000;

/** A running engine, as this module drives it. */
export interface RunningEngine {
  /** Stops the engine, waits for a run in progress, and closes its database. */
  stop(): Promise<void>;
  /** Push, then pull, now. */
  sync(): Promise<void>;
}

/** Loads and starts the engine; it reports each snapshot. */
export type RunEngine = (
  userId: string,
  onSnapshot: (snapshot: SyncSnapshot) => void,
) => Promise<RunningEngine>;

type Message = { type: 'hello' } | { type: 'sync' } | { type: 'chip'; chip: SyncChip };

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

/** The browser events a following tab turns into sync requests. */
interface TabEvents {
  isVisible(): boolean;
  /** Subscribes to `online`, window `focus` or `visibilitychange`; returns the unsubscribe. */
  on(event: 'online' | 'focus' | 'visibilitychange', listener: () => void): () => void;
  /** Calls `listener` every `ms`; returns the stop. */
  every(ms: number, listener: () => void): () => void;
}

export interface SyncHost {
  /** navigator.locks, or undefined where the browser has none. */
  locks: LockRequester | undefined;
  /** A BroadcastChannel, or null where the browser has none. */
  channel(name: string): Channel | null;
  events: TabEvents;
  /** Loads and starts the engine: a chunk of its own, so the shell's first load stays light. */
  runEngine: RunEngine;
  /** Reports an engine that failed to start (OPS-N-001). */
  report(error: unknown): void;
}

export function lockName(userId: string): string {
  return `attendo-sync:${userId}`;
}

function browserHost(): SyncHost {
  return {
    locks: 'locks' in navigator ? navigator.locks : undefined,
    channel: (name) => (typeof BroadcastChannel === 'function' ? new BroadcastChannel(name) : null),
    events: {
      isVisible: () => document.visibilityState === 'visible',
      on(event, listener) {
        const target: EventTarget = event === 'visibilitychange' ? document : window;
        target.addEventListener(event, listener);
        return () => {
          target.removeEventListener(event, listener);
        };
      },
      every(ms, listener) {
        const id = window.setInterval(listener, ms);
        return () => {
          window.clearInterval(id);
        };
      },
    },
    // Both load in chunks of their own, after the shell (PERF-N-003, ADR-0027).
    runEngine: async (userId, onSnapshot) => {
      const { runEngine } = await import('./engine-runner');
      return runEngine(userId, onSnapshot);
    },
    report(error) {
      void import('../sentry/report')
        .then(({ reportError }) => {
          reportError(error, 'SYS-900');
        })
        .catch(() => undefined);
    },
  };
}

/**
 * Takes part in running sync for this user: leads when it gets the lock, else follows the
 * leader. Returns the cleanup, which stops the engine (or stops waiting for the lock).
 */
export function startSync(
  userId: string,
  onChip: (chip: SyncChip) => void,
  host: SyncHost = browserHost(),
): () => void {
  const channel = host.channel(lockName(userId));
  const abort = new AbortController();
  let engine: RunningEngine | null = null;
  let latest: SyncChip | null = null;
  let release: () => void = () => undefined;

  /** Nothing is sent once the cleanup has run: the channel may be closed by then. */
  function post(message: Message): void {
    if (!abort.signal.aborted) channel?.postMessage(message);
  }

  channel?.addEventListener('message', ({ data }) => {
    if (data.type === 'chip' && engine === null) onChip(data.chip);
    if (data.type === 'hello' && latest !== null) post({ type: 'chip', chip: latest });
    if (data.type === 'sync') {
      engine?.sync().catch((error: unknown) => {
        host.report(error);
      });
    }
  });

  /** A following tab asks the leader to sync on 4.4.7's triggers. */
  function askToSync(): void {
    if (engine === null) post({ type: 'sync' });
  }
  const unwire = [
    host.events.on('focus', askToSync),
    host.events.on('online', askToSync),
    host.events.on('visibilitychange', () => {
      if (host.events.isVisible()) askToSync();
    }),
    host.events.every(FOLLOWER_INTERVAL_MS, () => {
      if (host.events.isVisible()) askToSync();
    }),
  ];

  async function lead(): Promise<void> {
    try {
      engine = await host.runEngine(userId, ({ chip }) => {
        latest = chip;
        if (abort.signal.aborted) return;
        onChip(chip);
        post({ type: 'chip', chip });
      });
    } catch (error) {
      // No engine in this tab: the chip stays empty, and the lock goes to the next tab.
      host.report(error);
      return;
    }
    // Holds the lock until the cleanup runs.
    await new Promise<void>((resolve) => {
      release = resolve;
      if (abort.signal.aborted) resolve();
    });
    const running = engine;
    engine = null;
    await running.stop();
  }

  if (host.locks === undefined) {
    void lead();
  } else {
    host.locks
      .request(lockName(userId), { signal: abort.signal }, lead)
      // An abort while waiting rejects: that's the cleanup, not a failure.
      .catch(() => undefined);
    post({ type: 'hello' });
  }

  return () => {
    abort.abort();
    release();
    for (const stop of unwire) stop();
    channel?.close();
  };
}
