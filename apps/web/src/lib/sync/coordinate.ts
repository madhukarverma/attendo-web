import { SYNC_VERSION, type SyncSnapshot } from '@attendo/sync';
import { reportLazily } from '../sentry/report-lazily';

// Which tab runs the sync engine (spec 4.4.7, carried from TG6's review). Every open tab of the
// app would otherwise push and pull on its own timers. One tab at a time holds a Web Lock named
// for the user and runs the engine; when it closes, the browser hands the lock to the next tab.
// The tabs talk over a BroadcastChannel of the same name, and only about sync, never rows: the
// leader shares what its engine reports (4.4.8), and the others pass on what this tab's screens
// saved (4.4.4) and ask it to sync as they open, on their own focus, return to view, `online`, and
// every 60 seconds while they are visible, so the tab a student is using syncs on 4.4.7's triggers
// even when the leading tab sits in the background. A browser without Web Locks runs the engine in
// each tab, which stays correct (the server applies each change once), only busier.
//
// The lock's name carries SYNC_VERSION, so a tab still open on an older release, which skips the
// tables it doesn't know, never keeps this one from syncing: each version has a running tab.
//
// Sign-out (4.4.9) is shared by all of them, under the name without a version: the tab that signs
// out tells the others, which stop and leave the app, stops its own part, tells them again (for a
// tab opened meanwhile), then deletes the device database while holding the lock. The lock is
// granted only once the running tab's engine has stopped and closed the database. That guarantee
// needs Web Locks, which every supported browser has; without them the delete waits only for this
// tab.

/** 4.4.7: a visible tab syncs this often (the engine's own SYNC_INTERVAL_MS). */
export const FOLLOWER_INTERVAL_MS = 60_000;

/** 4.4.9: how long sign-out waits for the other tabs to let go of the lock before giving up. */
export const SIGN_OUT_WAIT_MS = 10_000;

/** What a tab may ask of the engine: sync now, or push what a screen has just saved, soon. */
type Request = 'sync' | 'changed';

/** A running engine, as this module drives it. */
export interface RunningEngine extends Record<Request, () => Promise<void>> {
  /** Stops the engine, waits for a run in progress, and closes its database. */
  stop(): Promise<void>;
}

/** Loads and starts the engine; it reports each snapshot. */
export type RunEngine = (
  userId: string,
  onSnapshot: (snapshot: SyncSnapshot) => void,
) => Promise<RunningEngine>;

type Message =
  | { type: 'hello' }
  | { type: Request }
  | { type: 'snapshot'; snapshot: SyncSnapshot }
  | { type: 'sign-out' };

/** What a tab hears from sync: the engine's state, and another tab signing the user out. */
export interface SyncListeners {
  onSnapshot: (snapshot: SyncSnapshot) => void;
  /** Another tab is signing the user out: this tab has stopped syncing and must leave (4.4.9). */
  onSignOut: () => void;
}

/** This tab's part in running sync. */
export interface SyncSession {
  /** Push, then pull, now: this tab's engine, or the running tab's. */
  sync(): void;
  /** A screen has saved a change: whichever engine runs reports it, and pushes it soon (4.4.4). */
  changed(): void;
  /**
   * Stops taking part: stops the engine (or stops waiting for the lock). Resolves once the engine
   * has stopped and closed its database. Calling it again returns the same promise.
   */
  stop(): Promise<void>;
  /**
   * 4.4.9: tells the user's other tabs to stop and leave, stops this one, then runs `clear`
   * (deleting the device database) under the lock, once no engine has the database open.
   */
  signOut(clear: () => Promise<void>): Promise<void>;
}

interface Channel {
  postMessage(message: Message): void;
  addEventListener(type: 'message', listener: (event: MessageEvent<Message>) => void): void;
  close(): void;
}

/** The part of navigator.locks this uses: an exclusive lock that a waiter can stop waiting for. */
interface LockRequester {
  request(
    name: string,
    options: { signal?: AbortSignal },
    callback: () => Promise<unknown>,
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

/** The user's name for the tabs of every release: release 0.1's lock, and the sign-out channel. */
export function commonName(userId: string): string {
  return `attendo-sync:${userId}`;
}

/** The lock and channel of the tabs that know the same synced tables as this one. */
export function lockName(userId: string): string {
  return `${commonName(userId)}:${String(SYNC_VERSION)}`;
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
    // Loads in a chunk of its own, after the shell (PERF-N-003).
    runEngine: async (userId, onSnapshot) => {
      const { runEngine } = await import('./engine-runner');
      return runEngine(userId, onSnapshot);
    },
    report: reportLazily,
  };
}

/**
 * Takes part in running sync for this user: leads when it gets the lock, else follows the
 * leader. Returns the session; its stop() is the cleanup.
 */
export function startSync(
  userId: string,
  { onSnapshot, onSignOut }: SyncListeners,
  host: SyncHost = browserHost(),
): SyncSession {
  const channel = host.channel(lockName(userId));
  const everyRelease = host.channel(commonName(userId));
  const abort = new AbortController();
  let engine: RunningEngine | null = null;
  let latest: SyncSnapshot | null = null;
  let release: () => void = () => undefined;
  let stopped: Promise<void> | null = null;
  // This tab's turn at the lock: settles once it no longer runs the engine, or never will.
  let turn: Promise<void> | null = null;
  let failed = false;

  /** Nothing is sent once the cleanup has run: the channel may be closed by then. */
  function post(message: Message): void {
    if (!abort.signal.aborted) channel?.postMessage(message);
  }

  channel?.addEventListener('message', ({ data }) => {
    if (data.type === 'snapshot' && engine === null) onSnapshot(data.snapshot);
    // A tab has just opened: it hears where sync stands, and sync runs at once (4.4.7, app start).
    // The last failure stays out: signing in again there may have ended it, and that sync tells.
    if (data.type === 'hello' && latest !== null) {
      post({ type: 'snapshot', snapshot: { ...latest, lastError: null } });
      ask('sync');
    }
    // Only the running tab answers: a waiting one would pass the request on to the other waiting
    // tabs, and those back to it, without end.
    if ((data.type === 'sync' || data.type === 'changed') && engine !== null) ask(data.type);
  });
  everyRelease?.addEventListener('message', ({ data }) => {
    if (data.type !== 'sign-out') return;
    void stop();
    onSignOut();
  });

  /** Asks this tab's engine, or the running tab's; and leads itself if nobody does. */
  function ask(request: Request): void {
    if (engine === null) {
      post({ type: request });
      takeTurn();
      return;
    }
    engine[request]().catch((error: unknown) => {
      // What was still under way when the engine stopped has no database left to read.
      if (!abort.signal.aborted) host.report(error);
    });
  }

  /** A following tab asks the leader to sync on 4.4.7's triggers; the leader's engine has its own. */
  function askToSync(): void {
    if (engine === null) ask('sync');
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
      const running = await host.runEngine(userId, (snapshot) => {
        latest = snapshot;
        if (abort.signal.aborted) return;
        onSnapshot(snapshot);
        post({ type: 'snapshot', snapshot });
      });
      if (!abort.signal.aborted) {
        engine = running;
        // For a change saved while the engine loaded, when nobody could be told.
        ask('changed');
        // Holds the lock until the cleanup runs.
        await new Promise<void>((resolve) => {
          release = resolve;
        });
        engine = null;
      }
      await running.stop();
    } catch (error) {
      // No engine in this tab: the lock goes to the next one, and this one tries again at its next
      // trigger. A chunk that won't load is reported once, not at each try.
      if (!failed) host.report(error);
      failed = true;
    }
  }

  /** Waits for the lock, then runs the engine; does nothing while it already waits or runs. */
  function takeTurn(): void {
    if (turn !== null || abort.signal.aborted) return;
    const led: Promise<unknown> =
      host.locks === undefined
        ? lead()
        : host.locks.request(lockName(userId), { signal: abort.signal }, lead);
    // An abort while waiting rejects: that's the cleanup, not a failure.
    turn = led
      .catch(() => undefined)
      .then(() => {
        turn = null;
      });
  }
  takeTurn();
  if (host.locks !== undefined) post({ type: 'hello' });

  function stop(): Promise<void> {
    if (stopped === null) {
      stopped = turn ?? Promise.resolve();
      abort.abort();
      release();
      for (const unsubscribe of unwire) unsubscribe();
      channel?.close();
      everyRelease?.close();
    }
    return stopped;
  }

  /** Runs `task` while holding the locks: no tab of this release or of 0.1 runs an engine then. */
  // A tab that never lets go (it can't hear us) makes sign-out fail rather than hang.
  async function exclusively(task: () => Promise<void>): Promise<void> {
    const { locks } = host;
    if (locks === undefined) {
      await task();
      return;
    }
    const waited = new AbortController();
    const timer = setTimeout(() => {
      waited.abort(new DOMException('The other tabs kept the sync lock.', 'TimeoutError'));
    }, SIGN_OUT_WAIT_MS);
    const options = { signal: waited.signal };
    try {
      await locks.request(lockName(userId), options, () =>
        locks.request(commonName(userId), options, () => {
          clearTimeout(timer);
          return task();
        }),
      );
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    sync() {
      ask('sync');
    },
    changed() {
      ask('changed');
    },
    stop,
    async signOut(clear) {
      if (stopped === null) everyRelease?.postMessage({ type: 'sign-out' });
      await stop();
      // Again on a channel of its own (this tab's is closed now), for a tab opened meanwhile.
      const again = host.channel(commonName(userId));
      again?.postMessage({ type: 'sign-out' });
      again?.close();
      await exclusively(clear);
    },
  };
}
