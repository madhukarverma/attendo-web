import { SYNC_INTERVAL_MS, SYNC_VERSION, type SyncChip, type SyncSnapshot } from '@attendo/sync';
import { describe, expect, it, vi } from 'vitest';
import {
  commonName,
  FOLLOWER_INTERVAL_MS,
  lockName,
  SIGN_OUT_WAIT_MS,
  startSync,
  type RunEngine,
  type RunningEngine,
  type SyncHost,
} from './coordinate';

// 4.4.7 (carried from TG6's review): one tab at a time runs the engine, under a Web Lock; the
// others show what it reports, pass on what they saved and ask it to sync on their own triggers.
// Fakes stand in for
// navigator.locks, BroadcastChannel and the tab's events, which behave the same way: a lock goes
// to the next waiter for its name when its holder's callback settles, and a message reaches every
// other channel of the same name, never its sender, a moment later. A closed channel throws on
// postMessage, as BroadcastChannel does.

type Callback = () => Promise<unknown>;

class FakeLocks {
  private readonly holders = new Set<string>();
  private readonly waiting: {
    name: string;
    callback: Callback;
    done: (v: unknown) => void;
    fail: (e: unknown) => void;
  }[] = [];

  request(name: string, options: { signal?: AbortSignal }, callback: Callback): Promise<unknown> {
    return new Promise((done, fail) => {
      const entry = { name, callback, done, fail };
      options.signal?.addEventListener('abort', () => {
        const index = this.waiting.indexOf(entry);
        if (index >= 0) {
          this.waiting.splice(index, 1);
          fail(new DOMException('aborted', 'AbortError'));
        }
      });
      this.waiting.push(entry);
      this.next(name);
    });
  }

  get held(): string[] {
    return [...this.holders];
  }

  private next(name: string): void {
    if (this.holders.has(name)) return;
    const index = this.waiting.findIndex((entry) => entry.name === name);
    const [entry] = index < 0 ? [] : this.waiting.splice(index, 1);
    if (entry === undefined) return;
    this.holders.add(name);
    const settle = (tell: () => void) => {
      this.holders.delete(name);
      tell();
      this.next(name);
    };
    void entry.callback().then(
      (value) => {
        settle(() => {
          entry.done(value);
        });
      },
      (error: unknown) => {
        settle(() => {
          entry.fail(error);
        });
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

/** An engine that reports `chip` at start, and records what it is asked. */
function fakeEngine(chip: SyncChip = saved) {
  const stop = vi.fn(() => Promise.resolve());
  const sync = vi.fn(() => Promise.resolve());
  const changed = vi.fn(() => Promise.resolve());
  const running: RunningEngine = { stop, sync, changed };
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
    changed,
    report: (next: SyncChip, lastError: SyncSnapshot['lastError'] = null) => {
      report({ ...snapshot(next), lastError });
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

/** An engine that takes its time to stop, until `finish`. */
function slowEngine() {
  let finish: () => void = () => undefined;
  const stop = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  const engine = fakeEngine();
  const running: RunningEngine = { stop, sync: engine.sync, changed: engine.changed };
  return {
    run: () => Promise.resolve(running),
    stop,
    finish: () => {
      finish();
    },
  };
}

/** What a tab listens for: the engine's snapshots (a mock unless given) and a sign-out mock. */
function listen(onSnapshot: (snapshot: SyncSnapshot) => void = vi.fn()) {
  return { onSnapshot, onSignOut: vi.fn() };
}

/** The messages of one kind sent so far. */
function posted(bus: ReturnType<typeof channelBus>, type: string) {
  return bus.posted.filter((message) => (message as { type: string }).type === type);
}

const USER = '0194f3a2-7c1e-7d3b-9a4f-2b6c8d0e1f23';

describe('4.4.7 one tab runs the sync engine', () => {
  it('a waiting tab asks as often as the engine syncs by itself', () => {
    expect(FOLLOWER_INTERVAL_MS).toBe(SYNC_INTERVAL_MS);
  });

  it('names the lock for the user and the version, and keeps the name of release 0.1', () => {
    expect(lockName(USER)).toBe(`attendo-sync:${USER}:${String(SYNC_VERSION)}`);
    expect(commonName(USER)).toBe(`attendo-sync:${USER}`);
  });

  it('the first tab takes the lock, runs the engine and shows what it reports', async () => {
    const locks = new FakeLocks();
    const bus = channelBus();
    const engine = fakeEngine();
    const onSnapshot = vi.fn();
    const { host, events } = tab({ locks, bus }, engine.run);
    const cleanup = startSync('user-1', listen(onSnapshot), host);
    await flush();
    expect(engine.run).toHaveBeenCalledWith('user-1', expect.any(Function));
    expect(locks.held).toEqual([lockName('user-1')]);
    expect(onSnapshot).toHaveBeenLastCalledWith(snapshot(saved));
    expect(bus.posted).toContainEqual({ type: 'snapshot', snapshot: snapshot(saved) });
    void cleanup.stop();
    await flush();
    expect(engine.stop).toHaveBeenCalledTimes(1);
    expect(locks.held).toEqual([]);
    expect(events.wired).toBe(0);
  });

  it('a second tab waits, shows what the running tab reports, and takes over when that tab closes', async () => {
    const locks = new FakeLocks();
    const bus = channelBus();
    const first = fakeEngine();
    const second = fakeEngine(saving);
    const seen = vi.fn();
    const closeFirst = startSync('user-1', listen(), tab({ locks, bus }, first.run).host);
    await flush();
    const closeSecond = startSync('user-1', listen(seen), tab({ locks, bus }, second.run).host);
    await flush();
    // Its hello is answered with what the running tab has now.
    expect(second.run).not.toHaveBeenCalled();
    expect(seen).toHaveBeenLastCalledWith(snapshot(saved));
    first.report(saving);
    await flush();
    expect(seen).toHaveBeenLastCalledWith(snapshot(saving));

    void closeFirst.stop();
    await flush();
    expect(first.stop).toHaveBeenCalledTimes(1);
    expect(second.run).toHaveBeenCalledTimes(1);
    void closeSecond.stop();
    await flush();
    expect(second.stop).toHaveBeenCalledTimes(1);
  });

  it('a waiting tab asks the running tab to sync as it opens, on focus, online, return to view and every minute', async () => {
    const locks = new FakeLocks();
    const bus = channelBus();
    const first = fakeEngine();
    const second = fakeEngine();
    const leader = tab({ locks, bus }, first.run);
    const follower = tab({ locks, bus }, second.run);
    const closeFirst = startSync('user-1', listen(), leader.host);
    await flush();
    const closeSecond = startSync('user-1', listen(), follower.host);
    await flush();
    expect(follower.events.intervals).toEqual([FOLLOWER_INTERVAL_MS]);
    expect(first.sync).toHaveBeenCalledTimes(1);

    follower.events.fire('focus');
    await flush();
    expect(first.sync).toHaveBeenCalledTimes(2);
    follower.events.fire('online');
    await flush();
    expect(first.sync).toHaveBeenCalledTimes(3);
    follower.events.setVisible(false);
    follower.events.tick();
    await flush();
    // Hidden, it asks for nothing: neither going out of view nor its interval.
    expect(first.sync).toHaveBeenCalledTimes(3);
    follower.events.setVisible(true);
    await flush();
    expect(first.sync).toHaveBeenCalledTimes(4);
    follower.events.tick();
    await flush();
    expect(first.sync).toHaveBeenCalledTimes(5);
    expect(second.sync).not.toHaveBeenCalled();
    // A sync that fails outside the engine's own handling is reported, not thrown.
    const failure = new Error('sync failed');
    first.sync.mockRejectedValueOnce(failure);
    follower.events.fire('focus');
    await flush();
    expect(leader.report).toHaveBeenCalledWith(failure);

    void closeSecond.stop();
    void closeFirst.stop();
    await flush();
  });

  it('4.4.9 a tab opened by signing in again hears no failure of before', async () => {
    const locks = new FakeLocks();
    const bus = channelBus();
    const engine = fakeEngine();
    const leader = startSync('user-1', listen(), tab({ locks, bus }, engine.run).host);
    await flush();
    engine.report(saving, 'SYNC-202');
    const seen = vi.fn();
    const signedIn = startSync('user-1', listen(seen), tab({ locks, bus }, fakeEngine().run).host);
    await flush();
    expect(seen.mock.calls).toEqual([[snapshot(saving)]]);
    // What the sync it asked for says is news to it again.
    engine.report(saving, 'SYNC-201');
    await flush();
    expect(seen).toHaveBeenLastCalledWith({ ...snapshot(saving), lastError: 'SYNC-201' });
    void signedIn.stop();
    void leader.stop();
    await flush();
  });

  it('the running tab leaves its own triggers to the engine and posts no sync requests', async () => {
    const locks = new FakeLocks();
    const bus = channelBus();
    const engine = fakeEngine();
    const leader = tab({ locks, bus }, engine.run);
    const cleanup = startSync('user-1', listen(), leader.host);
    await flush();
    leader.events.fire('focus');
    leader.events.fire('online');
    leader.events.tick();
    await flush();
    expect(bus.posted).not.toContainEqual({ type: 'sync' });
    void cleanup.stop();
    await flush();
  });

  it('a waiting tab waits once, however often it asks', async () => {
    const locks = new FakeLocks();
    const bus = channelBus();
    const leader = startSync('user-1', listen(), tab({ locks, bus }, fakeEngine().run).host);
    const waiting = tab({ locks, bus }, fakeEngine().run);
    const request = vi.spyOn(locks, 'request');
    const follower = startSync('user-1', listen(), waiting.host);
    await flush();
    waiting.events.fire('focus');
    follower.changed();
    follower.sync();
    await flush();
    expect(request).toHaveBeenCalledTimes(1);
    void follower.stop();
    void leader.stop();
    await flush();
  });

  it('a tab closed while it waits stops waiting and never runs the engine', async () => {
    const locks = new FakeLocks();
    const bus = channelBus();
    const first = fakeEngine();
    const second = fakeEngine();
    const closeFirst = startSync('user-1', listen(), tab({ locks, bus }, first.run).host);
    await flush();
    const closeSecond = startSync('user-1', listen(), tab({ locks, bus }, second.run).host);
    void closeSecond.stop();
    await flush();
    void closeFirst.stop();
    await flush();
    expect(second.run).not.toHaveBeenCalled();
    expect(locks.held).toEqual([]);
  });

  it('a cleanup that comes while the engine loads still stops it, and posts nothing to the closed channel', async () => {
    const locks = new FakeLocks();
    const bus = channelBus();
    const engine = fakeEngine();
    let started: () => void = () => undefined;
    const seen = vi.fn();
    const runEngine = vi.fn<RunEngine>(
      (userId, onSnapshot) =>
        new Promise((resolve) => {
          started = () => {
            // The engine's first report arrives after the cleanup closed the channel.
            resolve(engine.run(userId, onSnapshot));
          };
        }),
    );
    const cleanup = startSync('user-1', listen(seen), tab({ locks, bus }, runEngine).host);
    await flush();
    void cleanup.stop();
    expect(() => {
      started();
    }).not.toThrow();
    await flush();
    expect(engine.stop).toHaveBeenCalledTimes(1);
    // Nothing is asked of an engine about to close its database.
    expect(engine.changed).not.toHaveBeenCalled();
    expect(seen).not.toHaveBeenCalled();
    expect(bus.posted).toEqual([{ type: 'hello' }]);
    expect(locks.held).toEqual([]);
  });

  it('without Web Locks or BroadcastChannel each tab runs its own engine', async () => {
    const engine = fakeEngine();
    const seen = vi.fn();
    const cleanup = startSync('user-1', listen(seen), tab({}, engine.run).host);
    await flush();
    expect(engine.run).toHaveBeenCalledTimes(1);
    expect(seen).toHaveBeenLastCalledWith(snapshot(saved));
    void cleanup.stop();
    await flush();
    expect(engine.stop).toHaveBeenCalledTimes(1);
  });

  it('without Web Locks each tab shows what its own engine reports', async () => {
    const bus = channelBus();
    const seen = vi.fn();
    const first = startSync('user-1', listen(seen), tab({ bus }, fakeEngine(saved).run).host);
    await flush();
    const second = startSync('user-1', listen(), tab({ bus }, fakeEngine(saving).run).host);
    await flush();
    expect(bus.posted).toContainEqual({ type: 'snapshot', snapshot: snapshot(saving) });
    expect(seen).toHaveBeenLastCalledWith(snapshot(saved));
    void first.stop();
    void second.stop();
    await flush();
  });

  it('an engine that fails to load is reported, leaves the chip empty and frees the lock', async () => {
    const locks = new FakeLocks();
    const bus = channelBus();
    const error = new Error('chunk failed');
    const seen = vi.fn();
    const failing = tab(
      { locks, bus },
      vi.fn<RunEngine>(() => Promise.reject(error)),
    );
    const closeFirst = startSync('user-1', listen(seen), failing.host);
    await flush();
    expect(seen).not.toHaveBeenCalled();
    expect(failing.report).toHaveBeenCalledWith(error);
    expect(locks.held).toEqual([]);

    // The next tab that asks gets the lock and runs the engine.
    const next = fakeEngine();
    const closeSecond = startSync('user-1', listen(), tab({ locks, bus }, next.run).host);
    await flush();
    expect(next.run).toHaveBeenCalledTimes(1);
    void closeSecond.stop();
    void closeFirst.stop();
    await flush();
  });

  it('an engine that failed to load is tried again at the next trigger or save, and reported once', async () => {
    const engine = fakeEngine();
    const run = vi.fn<RunEngine>(engine.run);
    run.mockRejectedValueOnce(new Error('chunk failed'));
    run.mockRejectedValueOnce(new Error('chunk failed again'));
    const only = tab({ locks: new FakeLocks(), bus: channelBus() }, run);
    const session = startSync('user-1', listen(), only.host);
    await flush();
    only.events.fire('focus');
    await flush();
    expect(run).toHaveBeenCalledTimes(2);
    session.changed();
    await flush();
    expect(run).toHaveBeenCalledTimes(3);
    expect(only.report).toHaveBeenCalledTimes(1);
    // It runs now, and hears of the change that brought it back.
    expect(engine.changed).toHaveBeenCalledTimes(1);
    only.events.fire('focus');
    await flush();
    expect(run).toHaveBeenCalledTimes(3);
    await session.stop();
    expect(engine.stop).toHaveBeenCalledTimes(1);
    // Stopped for good: nothing brings it back.
    session.changed();
    await flush();
    expect(run).toHaveBeenCalledTimes(3);
  });

  it('4.4.4 changed() tells the engine that runs, in this tab or another, once also as it starts', async () => {
    const locks = new FakeLocks();
    const bus = channelBus();
    const first = fakeEngine();
    const second = fakeEngine();
    const leader = startSync('user-1', listen(), tab({ locks, bus }, first.run).host);
    await flush();
    // For a change saved while the engine loaded, when there was nobody to tell.
    expect(first.changed).toHaveBeenCalledTimes(1);
    const follower = startSync('user-1', listen(), tab({ locks, bus }, second.run).host);
    await flush();
    // The second tab's opening asked for a sync, and nothing below does.
    first.sync.mockClear();
    leader.changed();
    expect(first.changed).toHaveBeenCalledTimes(2);
    follower.changed();
    await flush();
    expect(first.changed).toHaveBeenCalledTimes(3);
    expect(first.sync).not.toHaveBeenCalled();
    expect(second.changed).not.toHaveBeenCalled();
    void follower.stop();
    void leader.stop();
    await flush();
  });

  it('what was under way when the engine stopped is not reported, a failure before that is', async () => {
    const engine = fakeEngine();
    const only = tab({ locks: new FakeLocks() }, engine.run);
    const session = startSync('user-1', listen(), only.host);
    await flush();
    const failure = new Error('save failed');
    engine.changed.mockRejectedValueOnce(failure);
    session.changed();
    await flush();
    expect(only.report).toHaveBeenCalledWith(failure);
    engine.changed.mockReturnValueOnce(
      flush().then(() => Promise.reject(new Error('Database has been closed'))),
    );
    session.changed();
    await session.stop();
    await flush();
    expect(only.report).toHaveBeenCalledTimes(1);
  });

  it("sync() syncs this tab's engine, or asks the running tab from a waiting one", async () => {
    const locks = new FakeLocks();
    const bus = channelBus();
    const first = fakeEngine();
    const second = fakeEngine();
    const leader = startSync('user-1', listen(), tab({ locks, bus }, first.run).host);
    await flush();
    const follower = startSync('user-1', listen(), tab({ locks, bus }, second.run).host);
    await flush();
    first.sync.mockClear();
    leader.sync();
    expect(first.sync).toHaveBeenCalledTimes(1);
    follower.sync();
    await flush();
    expect(first.sync).toHaveBeenCalledTimes(2);
    expect(second.sync).not.toHaveBeenCalled();
    void follower.stop();
    void leader.stop();
    await flush();
  });

  it('with three tabs open, one request is one sync: a waiting tab passes no request on', async () => {
    const locks = new FakeLocks();
    const bus = channelBus();
    const first = fakeEngine();
    const leader = startSync('user-1', listen(), tab({ locks, bus }, first.run).host);
    await flush();
    const second = startSync('user-1', listen(), tab({ locks, bus }, fakeEngine().run).host);
    const third = startSync('user-1', listen(), tab({ locks, bus }, fakeEngine().run).host);
    await flush();
    // One for each tab that opened.
    expect(first.sync).toHaveBeenCalledTimes(2);
    first.sync.mockClear();
    second.sync();
    // The messages travel as microtasks here, so a request that goes round fills these turns.
    for (let turn = 0; turn < 50; turn += 1) await Promise.resolve();
    void second.stop();
    void third.stop();
    void leader.stop();
    await flush();
    expect(first.sync).toHaveBeenCalledTimes(1);
    expect(posted(bus, 'sync')).toHaveLength(1);
  });

  it('stop() resolves once the engine has stopped, and again with the same promise', async () => {
    const locks = new FakeLocks();
    const engine = slowEngine();
    const session = startSync('user-1', listen(), tab({ locks }, engine.run).host);
    await flush();
    const stopped = vi.fn();
    const first = session.stop();
    void first.then(stopped);
    await flush();
    expect(engine.stop).toHaveBeenCalledTimes(1);
    expect(stopped).not.toHaveBeenCalled();
    engine.finish();
    await flush();
    expect(stopped).toHaveBeenCalledTimes(1);
    expect(session.stop()).toBe(first);
    expect(engine.stop).toHaveBeenCalledTimes(1);
    expect(locks.held).toEqual([]);
  });

  it('4.4.9 signOut() stops every tab of the user before the data goes', async () => {
    const locks = new FakeLocks();
    const bus = channelBus();
    const first = fakeEngine();
    const second = fakeEngine();
    const third = fakeEngine();
    const leaderListeners = listen();
    const waiterListeners = listen();
    const leader = startSync('user-1', leaderListeners, tab({ locks, bus }, first.run).host);
    await flush();
    const waiter = startSync('user-1', waiterListeners, tab({ locks, bus }, second.run).host);
    await flush();
    const signingOut = startSync('user-1', listen(), tab({ locks, bus }, third.run).host);
    await flush();

    let heldWhileClearing: string[] = [];
    const clear = vi.fn(() => {
      heldWhileClearing = locks.held;
      return Promise.resolve();
    });
    await signingOut.signOut(clear);
    await flush();
    expect(clear).toHaveBeenCalledTimes(1);
    // Release 0.1's lock too: a tab of it may still be open.
    expect(heldWhileClearing).toEqual([lockName('user-1'), commonName('user-1')]);
    expect(bus.posted).toContainEqual({ type: 'sign-out' });
    expect(leaderListeners.onSignOut).toHaveBeenCalledTimes(1);
    expect(waiterListeners.onSignOut).toHaveBeenCalledTimes(1);
    expect(first.stop).toHaveBeenCalledTimes(1);
    // Nobody took the lock over: no engine runs for the user any more.
    expect(second.run).not.toHaveBeenCalled();
    expect(third.run).not.toHaveBeenCalled();
    expect(locks.held).toEqual([]);
    void leader.stop();
    void waiter.stop();
  });

  it('4.4.9 the data goes only once a running tab that stops late has closed its database', async () => {
    const locks = new FakeLocks();
    const bus = channelBus();
    const engine = slowEngine();
    const leader = startSync('user-1', listen(), tab({ locks, bus }, engine.run).host);
    await flush();
    const signingOut = startSync('user-1', listen(), tab({ locks, bus }, fakeEngine().run).host);
    await flush();
    const clear = vi.fn(() => Promise.resolve());
    const done = signingOut.signOut(clear);
    await flush();
    expect(engine.stop).toHaveBeenCalledTimes(1);
    expect(clear).not.toHaveBeenCalled();
    engine.finish();
    await done;
    expect(clear).toHaveBeenCalledTimes(1);
    expect(locks.held).toEqual([]);
    void leader.stop();
  });

  it('4.4.9 a tab opened while signing out hears it too, and sign-out tells every tab twice', async () => {
    const locks = new FakeLocks();
    const bus = channelBus();
    const signingOut = startSync('user-1', listen(), tab({ locks, bus }, fakeEngine().run).host);
    await flush();
    const done = signingOut.signOut(() => Promise.resolve());
    // Opened after the first message went out.
    const lateListeners = listen();
    const late = startSync('user-1', lateListeners, tab({ locks, bus }, fakeEngine().run).host);
    await done;
    await flush();
    expect(lateListeners.onSignOut).toHaveBeenCalledTimes(1);
    expect(posted(bus, 'sign-out')).toHaveLength(2);
    void late.stop();
  });

  it.each([
    ['this version', lockName('user-1')],
    ['release 0.1', commonName('user-1')],
  ])(
    '4.4.9 a tab of %s that never lets go makes sign-out fail after the wait, without clearing',
    async (_of, name) => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      try {
        const locks = new FakeLocks();
        // Something holds the lock and never hears the sign-out.
        void locks.request(name, {}, () => new Promise<void>(() => undefined));
        const session = startSync('user-1', listen(), tab({ locks }, fakeEngine().run).host);
        const clear = vi.fn(() => Promise.resolve());
        const done = session.signOut(clear);
        const failed = expect(done).rejects.toThrow();
        await vi.advanceTimersByTimeAsync(SIGN_OUT_WAIT_MS);
        await failed;
        expect(clear).not.toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    },
  );

  it('4.4.9 without Web Locks the data goes once this tab has stopped; a failed clear rejects', async () => {
    const engine = fakeEngine();
    const session = startSync('user-1', listen(), tab({}, engine.run).host);
    await flush();
    const failure = new Error('blocked');
    const clear = vi.fn(() => {
      expect(engine.stop).toHaveBeenCalledTimes(1);
      return Promise.reject(failure);
    });
    await expect(session.signOut(clear)).rejects.toBe(failure);
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it('without Web Locks, an engine that fails to stop is reported', async () => {
    const error = new Error('close failed');
    const engine = fakeEngine();
    engine.stop.mockRejectedValueOnce(error);
    const lone = tab({}, engine.run);
    const session = startSync('user-1', listen(), lone.host);
    await flush();
    await session.stop();
    expect(lone.report).toHaveBeenCalledWith(error);
  });
});

describe('beside a tab still open on release 0.1', () => {
  /** What such a tab holds and hears: the lock, and the channel under the name without a version. */
  function oldTab(locks: FakeLocks, bus: ReturnType<typeof channelBus>) {
    let leave: () => void = () => undefined;
    void locks.request(
      commonName('user-1'),
      {},
      () =>
        new Promise<void>((resolve) => {
          leave = resolve;
        }),
    );
    const heard: unknown[] = [];
    const channel = bus.channel(commonName('user-1'));
    channel.addEventListener('message', ({ data }) => heard.push(data));
    return {
      heard,
      says: (message: unknown) => {
        channel.postMessage(message);
      },
      leave: () => {
        leave();
      },
    };
  }

  it('this version syncs by itself, since the old tab skips the tables it does not know', async () => {
    const locks = new FakeLocks();
    const bus = channelBus();
    const old = oldTab(locks, bus);
    const engine = fakeEngine();
    const listeners = listen();
    const session = startSync('user-1', listeners, tab({ locks, bus }, engine.run).host);
    await flush();
    expect(engine.run).toHaveBeenCalledTimes(1);
    session.sync();
    session.changed();
    await flush();
    // Neither hears the other's talk about its own engine.
    expect(old.heard).toEqual([]);
    const seen = vi.mocked(listeners.onSnapshot).mock.calls.length;
    old.says({ type: 'chip', chip: saving });
    old.says({ type: 'sync' });
    await flush();
    expect(listeners.onSnapshot).toHaveBeenCalledTimes(seen);
    expect(listeners.onSignOut).not.toHaveBeenCalled();
    expect(engine.sync).toHaveBeenCalledTimes(1);
    await session.stop();
  });

  it('4.4.9 it signs out with this one, whichever of them the student uses', async () => {
    const locks = new FakeLocks();
    const bus = channelBus();
    const old = oldTab(locks, bus);
    const engine = fakeEngine();
    const session = startSync('user-1', listen(), tab({ locks, bus }, engine.run).host);
    await flush();
    const clear = vi.fn(() => Promise.resolve());
    const done = session.signOut(clear);
    await flush();
    expect(old.heard).toContainEqual({ type: 'sign-out' });
    // Its engine would open the deleted database again, so the data waits for it to stop.
    expect(clear).not.toHaveBeenCalled();
    old.leave();
    await done;
    expect(clear).toHaveBeenCalledTimes(1);

    const other = fakeEngine();
    const listeners = listen();
    startSync('user-1', listeners, tab({ locks, bus }, other.run).host);
    await flush();
    old.says({ type: 'sign-out' });
    await flush();
    expect(other.stop).toHaveBeenCalledTimes(1);
    expect(listeners.onSignOut).toHaveBeenCalledTimes(1);
    expect(locks.held).toEqual([]);
  });
});
