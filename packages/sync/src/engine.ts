// The sync engine (spec 4.4.7): when to push and pull, one run at a time, and the chip's state.
// Screens write through save() and remove(); everything else happens on its own.
import type { Clock } from '@attendo/core';
import type { SyncDatabase } from './db';
import { deleteRow, saveRow, type RowInput } from './local-write';
import { outboxCounts } from './outbox';
import { pullChanges } from './pull';
import { pushOutbox } from './push';
import { syncChip, type SyncChip } from './status';
import type { SyncRows, SyncTable } from './tables';
import { TransportError, type SyncTransport, type TransportCode } from './transport';

/** 4.4.4 step 5: the push after a local write waits this long for more writes. */
export const PUSH_DELAY_MS = 2_000;
/** 4.4.7: while the tab is visible, sync this often. */
export const SYNC_INTERVAL_MS = 60_000;

/** What the engine needs from the browser, so tests can drive it. */
export interface SyncEnvironment {
  isOnline(): boolean;
  isVisible(): boolean;
  /** Subscribes to `online`, window `focus` or `visibilitychange`; returns the unsubscribe. */
  on(event: 'online' | 'focus' | 'visibilitychange', listener: () => void): () => void;
}

export interface SyncSnapshot {
  chip: SyncChip;
  pending: number;
  dead: number;
  /** SYNC-201 (server unreachable or failing) or SYNC-202 (session expired) from the last run. */
  lastError: TransportCode | null;
}

export interface SyncEngine {
  /** Syncs now (after sign-in this is the full pull from 0) and wires the 4.4.7 triggers. */
  start(): void;
  /**
   * Unwires the triggers and cancels a waiting push. Until the next start(), runs are skipped and
   * save() and remove() refuse, so sign-out can wait for idle() and then delete the database.
   */
  stop(): void;
  /** Push, then pull. Calls during a run make one more run afterwards. */
  sync(): Promise<void>;
  /** Push only (the sign-out step, 4.4.9). */
  push(): Promise<void>;
  /** Resolves once no run is in progress or queued. */
  idle(): Promise<void>;
  save<T extends SyncTable>(table: T, row: RowInput<T>): Promise<SyncRows[T]>;
  remove<T extends SyncTable>(table: T, id: string): Promise<SyncRows[T] | null>;
  /**
   * Another engine over this database saved a change (a screen's, in this tab or another): reports
   * it, and pushes it 2 seconds after the last one, as save() does.
   */
  changed(): Promise<void>;
  snapshot(): Promise<SyncSnapshot>;
  subscribe(listener: (snapshot: SyncSnapshot) => void): () => void;
}

export interface SyncEngineOptions {
  db: SyncDatabase;
  transport: SyncTransport;
  clock: Clock;
  environment: SyncEnvironment;
}

/** The browser's environment: `navigator.onLine`, `document.visibilityState`, window events. */
export function browserEnvironment(): SyncEnvironment {
  return {
    isOnline: () => navigator.onLine,
    isVisible: () => document.visibilityState === 'visible',
    on(event, listener) {
      const target: EventTarget = event === 'visibilitychange' ? document : window;
      target.addEventListener(event, listener);
      return () => {
        target.removeEventListener(event, listener);
      };
    },
  };
}

export function createSyncEngine({
  db,
  transport,
  clock,
  environment,
}: SyncEngineOptions): SyncEngine {
  const listeners = new Set<(snapshot: SyncSnapshot) => void>();
  const unsubscribers: (() => void)[] = [];
  let pushTimer: ReturnType<typeof setTimeout> | undefined;
  let interval: ReturnType<typeof setInterval> | undefined;
  let pushing = false;
  let stopped = false;
  let lastError: TransportCode | null = null;
  let running: Promise<void> | null = null;
  let again: { pull: boolean } | null = null;

  async function snapshot(): Promise<SyncSnapshot> {
    const { pending, dead } = await outboxCounts(db);
    // On weak Wi-Fi the browser counts as online while nothing gets through: "Saving" would stand
    // there for good.
    const online = environment.isOnline() && lastError !== 'SYNC-201';
    return {
      chip: syncChip({ pending, dead, pushing, online }),
      pending,
      dead,
      lastError,
    };
  }

  async function notify(): Promise<void> {
    if (listeners.size === 0) return;
    const current = await snapshot();
    for (const listener of listeners) listener(current);
  }

  // Read through a call: stop() can change it while a run awaits, which narrowing can't see.
  function isStopped(): boolean {
    return stopped;
  }

  async function runOnce(withPull: boolean): Promise<void> {
    try {
      // 4.4.8: "Saving" while a push is in flight, never for a pull with nothing waiting.
      const willPush = (await outboxCounts(db)).pending > 0;
      if (willPush) {
        pushing = true;
        await notify();
      }
      try {
        await pushOutbox(db, transport, clock);
      } finally {
        pushing = false;
      }
      // A run with nothing to send has asked the server nothing: an earlier failure stands.
      if (willPush) {
        lastError = null;
        // The chip leaves "Saving" as soon as the push ends, not after the pull.
        await notify();
      }
      // After stop() (sign-out) a run still going skips its pull.
      if (withPull && !isStopped()) await pullChanges(db, transport);
      if (withPull) lastError = null;
    } catch (error) {
      // Only transport failures are expected here; anything else is a bug and is rethrown.
      if (!(error instanceof TransportError)) throw error;
      lastError = error.code;
    }
    await notify();
  }

  // One run at a time (4.4.5's lock keeps the server's order; this keeps the device's). A request
  // during a run is remembered and served by one more run.
  function run(withPull: boolean): Promise<void> {
    if (isStopped()) return running ?? Promise.resolve();
    if (running) {
      again = { pull: (again?.pull ?? false) || withPull };
      return running;
    }
    running = (async () => {
      try {
        await runOnce(withPull);
        while (again && !isStopped()) {
          const next = again;
          again = null;
          await runOnce(next.pull);
        }
      } finally {
        running = null;
        again = null;
      }
    })();
    return running;
  }

  /** Pushes whatever waits, without waiting out the 2 seconds. */
  function pushNow(): void {
    clearTimeout(pushTimer);
    void run(false);
  }

  function changed(): Promise<void> {
    clearTimeout(pushTimer);
    pushTimer = setTimeout(pushNow, PUSH_DELAY_MS);
    return notify();
  }

  function refuseIfStopped(): void {
    if (stopped) throw new Error('The sync engine has stopped: start it again before writing.');
  }

  function syncIfOnline(): void {
    if (environment.isOnline()) void run(true);
  }

  return {
    start() {
      stopped = false;
      unsubscribers.push(
        environment.on('online', syncIfOnline),
        environment.on('focus', syncIfOnline),
        environment.on('visibilitychange', () => {
          if (environment.isVisible()) syncIfOnline();
          // The page may stop running soon, on a phone within seconds.
          else pushNow();
        }),
      );
      interval = setInterval(() => {
        if (environment.isVisible()) syncIfOnline();
      }, SYNC_INTERVAL_MS);
      void run(true);
    },
    stop() {
      stopped = true;
      for (const unsubscribe of unsubscribers.splice(0)) unsubscribe();
      clearInterval(interval);
      clearTimeout(pushTimer);
      interval = undefined;
      pushTimer = undefined;
    },
    sync: () => run(true),
    push: () => run(false),
    idle: () => running ?? Promise.resolve(),
    async save(table, row) {
      refuseIfStopped();
      const saved = await saveRow(db, table, row, clock);
      await changed();
      return saved;
    },
    async remove(table, id) {
      refuseIfStopped();
      const removed = await deleteRow(db, table, id, clock);
      if (removed) await changed();
      return removed;
    },
    changed,
    snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
