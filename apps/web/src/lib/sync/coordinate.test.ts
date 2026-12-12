import type { SyncChip, SyncSnapshot } from '@attendo/sync';
import { describe, expect, it, vi } from 'vitest';
import { lockName, startSync, type RunEngine, type SyncHost } from './coordinate';

// 4.4.7 (carried from TG6's review): one tab at a time runs the engine, under a Web Lock; the
// others show its chip. Fakes stand in for navigator.locks and BroadcastChannel, which behave the
// same way: a lock goes to the next waiter when its holder's callback settles, and a message
// reaches every other channel of the same name, never its sender, a moment later.

type Callback = () => Promise<void>;

class FakeLocks {
  private holder: string | null = null;
  private readonly waiting: {
    callback: Callback;
    signal?: AbortSignal;
    done: (v: unknown) => void;
    fail: (e: unknown) => void;
  }[] = [];

  request(_name: string, options: { signal?: AbortSignal }, callback: Callback): Promise<unknown> {
    return new Promise((done, fail) => {
      const entry = { callback, signal: options.signal, done, fail };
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

const saved: SyncChip = { state: 'saved' };
const saving: SyncChip = { state: 'saving' };

function snapshot(chip: SyncChip): SyncSnapshot {
  return { chip, pending: 0, dead: 0, lastError: null };
}

/** An engine that reports `chip` at start, and records its stop. */
function fakeEngine(chip: SyncChip = saved) {
  const stop = vi.fn(() => Promise.resolve());
  let report: (snapshot: SyncSnapshot) => void = () => undefined;
  const run = vi.fn<RunEngine>((_userId, onSnapshot) => {
    report = onSnapshot;
    onSnapshot(snapshot(chip));
    return Promise.resolve(stop);
  });
  return {
    run,
    stop,
    report: (next: SyncChip) => {
      report(snapshot(next));
    },
  };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('4.4.7 one tab runs the sync engine', () => {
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
    const host: SyncHost = { locks, channel: bus.channel, runEngine: engine.run };
    const cleanup = startSync('user-1', onChip, host);
    await flush();
    expect(engine.run).toHaveBeenCalledWith('user-1', expect.any(Function));
    expect(onChip).toHaveBeenLastCalledWith(saved);
    expect(bus.posted).toContainEqual({ type: 'chip', chip: saved });
    cleanup();
    await flush();
    expect(engine.stop).toHaveBeenCalledTimes(1);
    expect(locks.held).toBe(false);
  });

  it("a second tab waits, shows the running tab's chip, and takes over when that tab closes", async () => {
    const locks = new FakeLocks();
    const bus = channelBus();
    const first = fakeEngine();
    const second = fakeEngine(saving);
    const firstChip = vi.fn();
    const secondChip = vi.fn();
    const closeFirst = startSync('user-1', firstChip, {
      locks,
      channel: bus.channel,
      runEngine: first.run,
    });
    await flush();
    const closeSecond = startSync('user-1', secondChip, {
      locks,
      channel: bus.channel,
      runEngine: second.run,
    });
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

  it('a tab closed while it waits stops waiting and never runs the engine', async () => {
    const locks = new FakeLocks();
    const bus = channelBus();
    const first = fakeEngine();
    const second = fakeEngine();
    const closeFirst = startSync('user-1', vi.fn(), {
      locks,
      channel: bus.channel,
      runEngine: first.run,
    });
    await flush();
    const closeSecond = startSync('user-1', vi.fn(), {
      locks,
      channel: bus.channel,
      runEngine: second.run,
    });
    closeSecond();
    await flush();
    closeFirst();
    await flush();
    expect(second.run).not.toHaveBeenCalled();
    expect(locks.held).toBe(false);
  });

  it('a cleanup that comes before the engine has started still stops it', async () => {
    const stop = vi.fn(() => Promise.resolve());
    let started: (value: () => Promise<void>) => void = () => undefined;
    const runEngine = vi.fn<RunEngine>(
      () =>
        new Promise((resolve) => {
          started = resolve;
        }),
    );
    const cleanup = startSync('user-1', vi.fn(), {
      locks: new FakeLocks(),
      channel: () => null,
      runEngine,
    });
    await flush();
    cleanup();
    started(stop);
    await flush();
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('without Web Locks or BroadcastChannel each tab runs its own engine', async () => {
    const engine = fakeEngine();
    const onChip = vi.fn();
    const cleanup = startSync('user-1', onChip, {
      locks: undefined,
      channel: () => null,
      runEngine: engine.run,
    });
    await flush();
    expect(engine.run).toHaveBeenCalledTimes(1);
    expect(onChip).toHaveBeenLastCalledWith(saved);
    cleanup();
    await flush();
    expect(engine.stop).toHaveBeenCalledTimes(1);
  });

  it('an engine that fails to load leaves the chip empty and nothing thrown', async () => {
    const onChip = vi.fn();
    const runEngine = vi.fn<RunEngine>(() => Promise.reject(new Error('chunk failed')));
    const cleanup = startSync('user-1', onChip, {
      locks: new FakeLocks(),
      channel: () => null,
      runEngine,
    });
    await flush();
    expect(onChip).not.toHaveBeenCalled();
    cleanup();
  });
});
