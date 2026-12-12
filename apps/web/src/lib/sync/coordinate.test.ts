import { SYNC_INTERVAL_MS, type SyncChip, type SyncSnapshot } from '@attendo/sync';
import { describe, expect, it, vi } from 'vitest';
import {
  FOLLOWER_INTERVAL_MS,
  lockName,
  startSync,
  type RunEngine,
  type RunningEngine,
  type SyncHost,
} from './coordinate';

// 4.4.7 (carried from TG6's review): one tab at a time runs the engine, under a Web Lock; the
// others show its chip and ask it to sync on their own triggers. Fakes stand in for
// navigator.locks, BroadcastChannel and the tab's events, which behave the same way: a lock goes
// to the next waiter when its holder's callback settles, and a message reaches every other
// channel of the same name, never its sender, a moment later. A closed channel throws on
// postMessage, as BroadcastChannel does.

type Callback = () => Promise<void>;

class FakeLocks {
  private holder: string | null = null;
  private readonly waiting: {
    callback: Callback;
    done: (v: unknown) => void;
    fail: (e: unknown) => void;
  }[] = [];

  request(_name: string, options: { signal?: AbortSignal }, callback: Callback): Promise<unknown> {
    return new Promise((done, fail) => {
      const entry = { callback, done, fail };
      options.signal?.addEventListener('abort', () => {
        const index = this.waiting.indexOf(entry);
        if (index >= 0) {
          this.waiting.splice(index, 1);
          fail(new DOMException('aborted', 'AbortError'));
        }
      });
      this.waiting.push(entry);
      this.next();
    });
  }

  get held(): boolean {
    return this.holder !== null;
  }

  private next(): void {
    if (this.holder !== null) return;
    const entry = this.waiting.shift();
    if (entry === undefined) return;
    this.holder = 'held';
    void entry.callback().then(
      (value) => {
        this.holder = null;
        entry.done(value);
        this.next();
      },
      (error: unknown) => {
        this.holder = null;
        entry.fail(error);
        this.next();
      },
    );
  }
}

type Listener = (event: MessageEvent) => void;

function channelBus() {
  const open = new Set<{ name: string; listeners: Listener[] }>();
  const posted: unknown[] = [];
  return {
    posted,
    channel: (name: string) => {
      const self = { name, listeners: [] as Listener[] };
      open.add(self);
      return {
        postMessage(message: unknown) {
          if (!open.has(self)) throw new DOMException('closed', 'InvalidStateError');
          posted.push(message);
          for (const other of open) {
            if (other === self || other.name !== name) continue;
            queueMicrotask(() => {
              for (const listener of other.listeners) listener({ data: message } as MessageEvent);
            });
          }
        },
        addEventListener(_type: 'message', listener: Listener) {
          self.listeners.push(listener);
        },
        close() {
          open.delete(self);
        },
      };
    },
  };
}

type TabEvent = 'online' | 'focus' | 'visibilitychange';

/** One tab's events: fire them, flip visibility, run the interval. */
function tabEvents() {
  const listeners = new Map<TabEvent, Set<() => void>>();
  const timers = new Set<{ ms: number; listener: () => void }>();
  let visible = true;
  return {
    events: {
      isVisible: () => visible,
      on(event: TabEvent, listener: () => void) {
        const set = listeners.get(event) ?? new Set();
        set.add(listener);
        listeners.set(event, set);
        return () => {
          set.delete(listener);
        };
      },
      every(ms: number, listener: () => void) {
        const timer = { ms, listener };
        timers.add(timer);
        return () => {
          timers.delete(timer);
        };
      },
    },
    fire(event: TabEvent) {
      for (const listener of listeners.get(event) ?? []) listener();
    },
    setVisible(next: boolean) {
      visible = next;
      this.fire('visibilitychange');
    },
    tick() {
      for (const timer of timers) timer.listener();
    },
    get wired(): number {
      let count = timers.size;
      for (const set of listeners.values()) count += set.size;
      return count;
    },
    get intervals(): number[] {
      return [...timers].map(({ ms }) => ms);
    },
  };
}

const saved: SyncChip = { state: 'saved' };
const saving: SyncChip = { state: 'saving' };

function snapshot(chip: SyncChip): SyncSnapshot {
  return { chip, pending: 0, dead: 0, lastError: null };
}

/** An engine that reports `chip` at start, and records its stop and sync calls. */
function fakeEngine(chip: SyncChip = saved) {
  const stop = vi.fn(() => Promise.resolve());
  const sync = vi.fn(() => Promise.resolve());
  const running: RunningEngine = { stop, sync };
  let report: (snapshot: SyncSnapshot) => void = () => undefined;
  const run = vi.fn<RunEngine>((_userId, onSnapshot) => {
    report = onSnapshot;
    onSnapshot(snapshot(chip));
    return Promise.resolve(running);
  });
  return {
    run,
    stop,
    sync,
    report: (next: SyncChip) => {
      report(snapshot(next));
    },
  };
}

/** A host for one tab; every tab of a test shares `locks` and `bus`. */
function tab(
  shared: { locks?: FakeLocks; bus?: ReturnType<typeof channelBus> },
  runEngine: RunEngine,
) {
  const events = tabEvents();
  const report = vi.fn();
  const host: SyncHost = {
    locks: shared.locks,
    channel: shared.bus ? shared.bus.channel : () => null,
    events: events.events,
    runEngine,
    report,
  };
  return { host, events, report };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('4.4.7 one tab runs the sync engine', () => {
  it('a waiting tab asks as often as the engine syncs by itself', () => {
    expect(FOLLOWER_INTERVAL_MS).toBe(SYNC_INTERVAL_MS);
  });

  it('names the lock and the channel for the user', () => {
    expect(lockName('0194f3a2-7c1e-7d3b-9a4f-2b6c8d0e1f23')).toBe(
      'attendo-sync:0194f3a2-7c1e-7d3b-9a4f-2b6c8d0e1f23',
    );
  });

  it('the first tab takes the lock, runs the engine and shows its chip', async () => {
    const locks = new FakeLocks();
    const bus = channelBus();
    const engine = fakeEngine();
    const onChip = vi.fn();
    const { host, events } = tab({ locks, bus }, engine.run);
    const cleanup = startSync('user-1', onChip, host);
    await flush();
    expect(engine.run).toHaveBeenCalledWith('user-1', expect.any(Function));
    expect(onChip).toHaveBeenLastCalledWith(saved);
    expect(bus.posted).toContainEqual({ type: 'chip', chip: saved });
    cleanup();
    await flush();
    expect(engine.stop).toHaveBeenCalledTimes(1);
    expect(locks.held).toBe(false);
    expect(events.wired).toBe(0);
  });

  it("a second tab waits, shows the running tab's chip, and takes over when that tab closes", async () => {
    const locks = new FakeLocks();
    const bus = channelBus();
    const first = fakeEngine();
    const second = fakeEngine(saving);
    const firstChip = vi.fn();
    const secondChip = vi.fn();
    const closeFirst = startSync('user-1', firstChip, tab({ locks, bus }, first.run).host);
    await flush();
    const closeSecond = startSync('user-1', secondChip, tab({ locks, bus }, second.run).host);
    await flush();
    // Its hello is answered with the chip the running tab has now.
    expect(second.run).not.toHaveBeenCalled();
    expect(secondChip).toHaveBeenLastCalledWith(saved);
    first.report(saving);
    await flush();
    expect(secondChip).toHaveBeenLastCalledWith(saving);

    closeFirst();
    await flush();
    expect(first.stop).toHaveBeenCalledTimes(1);
    expect(second.run).toHaveBeenCalledTimes(1);
    closeSecond();
    await flush();
    expect(second.stop).toHaveBeenCalledTimes(1);
  });

  it('a waiting tab asks the running tab to sync on focus, online, return to view and every minute', async () => {
    const locks = new FakeLocks();
    const bus = channelBus();
    const first = fakeEngine();
    const second = fakeEngine();
    const leader = tab({ locks, bus }, first.run);
    const follower = tab({ locks, bus }, second.run);
    const closeFirst = startSync('user-1', vi.fn(), leader.host);
    await flush();
    const closeSecond = startSync('user-1', vi.fn(), follower.host);
    await flush();
    expect(follower.events.intervals).toEqual([FOLLOWER_INTERVAL_MS]);

    follower.events.fire('focus');
    await flush();
    expect(first.sync).toHaveBeenCalledTimes(1);
    follower.events.fire('online');
    await flush();
    expect(first.sync).toHaveBeenCalledTimes(2);
    follower.events.setVisible(false);
    follower.events.tick();
    await flush();
    // Hidden, it asks for nothing: neither going out of view nor its interval.
    expect(first.sync).toHaveBeenCalledTimes(2);
    follower.events.setVisible(true);
    await flush();
    expect(first.sync).toHaveBeenCalledTimes(3);
    follower.events.tick();
    await flush();
    expect(first.sync).toHaveBeenCalledTimes(4);
    expect(second.sync).not.toHaveBeenCalled();
    // A sync that fails outside the engine's own handling is reported, not thrown.
    const failure = new Error('sync failed');
    first.sync.mockReturnValueOnce(Promise.reject(failure));
    follower.events.fire('focus');
    await flush();
    expect(leader.report).toHaveBeenCalledWith(failure);

    closeSecond();
    closeFirst();
    await flush();
  });

  it('the running tab leaves its own triggers to the engine and posts no sync requests', async () => {
    const locks = new FakeLocks();
    const bus = channelBus();
    const engine = fakeEngine();
    const leader = tab({ locks, bus }, engine.run);
    const cleanup = startSync('user-1', vi.fn(), leader.host);
    await flush();
    leader.events.fire('focus');
    leader.events.fire('online');
    leader.events.tick();
    await flush();
    expect(bus.posted).not.toContainEqual({ type: 'sync' });
    cleanup();
    await flush();
  });

  it('a tab closed while it waits stops waiting and never runs the engine', async () => {
    const locks = new FakeLocks();
    const bus = channelBus();
    const first = fakeEngine();
    const second = fakeEngine();
    const closeFirst = startSync('user-1', vi.fn(), tab({ locks, bus }, first.run).host);
    await flush();
    const closeSecond = startSync('user-1', vi.fn(), tab({ locks, bus }, second.run).host);
    closeSecond();
    await flush();
    closeFirst();
    await flush();
    expect(second.run).not.toHaveBeenCalled();
    expect(locks.held).toBe(false);
  });

  it('a cleanup that comes while the engine loads still stops it, and posts nothing to the closed channel', async () => {
    const locks = new FakeLocks();
    const bus = channelBus();
    const stop = vi.fn(() => Promise.resolve());
    const running: RunningEngine = { stop, sync: vi.fn(() => Promise.resolve()) };
    let started: () => void = () => undefined;
    const onChip = vi.fn();
    const runEngine = vi.fn<RunEngine>(
      (_userId, onSnapshot) =>
        new Promise((resolve) => {
          started = () => {
            // The engine's first report arrives after the cleanup closed the channel.
            onSnapshot(snapshot(saved));
            resolve(running);
          };
        }),
    );
    const cleanup = startSync('user-1', onChip, tab({ locks, bus }, runEngine).host);
    await flush();
    cleanup();
    expect(() => {
      started();
    }).not.toThrow();
    await flush();
    expect(stop).toHaveBeenCalledTimes(1);
    expect(onChip).not.toHaveBeenCalled();
    expect(bus.posted).not.toContainEqual({ type: 'chip', chip: saved });
    expect(locks.held).toBe(false);
  });

  it('without Web Locks or BroadcastChannel each tab runs its own engine', async () => {
    const engine = fakeEngine();
    const onChip = vi.fn();
    const cleanup = startSync('user-1', onChip, tab({}, engine.run).host);
    await flush();
    expect(engine.run).toHaveBeenCalledTimes(1);
    expect(onChip).toHaveBeenLastCalledWith(saved);
    cleanup();
    await flush();
    expect(engine.stop).toHaveBeenCalledTimes(1);
  });

  it('an engine that fails to load is reported, leaves the chip empty and frees the lock', async () => {
    const locks = new FakeLocks();
    const bus = channelBus();
    const error = new Error('chunk failed');
    const onChip = vi.fn();
    const failing = tab(
      { locks, bus },
      vi.fn<RunEngine>(() => Promise.reject(error)),
    );
    const closeFirst = startSync('user-1', onChip, failing.host);
    await flush();
    expect(onChip).not.toHaveBeenCalled();
    expect(failing.report).toHaveBeenCalledWith(error);
    expect(locks.held).toBe(false);

    // The next tab that asks gets the lock and runs the engine.
    const next = fakeEngine();
    const closeSecond = startSync('user-1', vi.fn(), tab({ locks, bus }, next.run).host);
    await flush();
    expect(next.run).toHaveBeenCalledTimes(1);
    closeSecond();
    closeFirst();
    await flush();
  });
});
