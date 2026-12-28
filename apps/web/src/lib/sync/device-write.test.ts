import { describe, expect, it, vi } from 'vitest';
import { later } from '../../test/later';

// Spec 4.4.4: a screen's write goes through an engine of its own that stops at once (the running
// tab pushes, once it is told), one write at a time, and the database closes whatever happens.

const sync = vi.hoisted(() => {
  const engines: { stop: ReturnType<typeof vi.fn>; idle: ReturnType<typeof vi.fn> }[] = [];
  return {
    engines,
    browserEnvironment: vi.fn(() => ({})),
    createRpcTransport: vi.fn(() => ({})),
    createSyncEngine: vi.fn(() => {
      const engine = { stop: vi.fn(), idle: vi.fn(() => Promise.resolve()) };
      engines.push(engine);
      return engine;
    }),
    openSyncDatabase: vi.fn(() => ({ close: vi.fn() })),
  };
});
vi.mock('@attendo/sync', () => sync);
vi.mock('../supabase/browser', () => ({ createSupabaseBrowserClient: () => ({}) }));
const session = vi.hoisted(() => ({ holdsSession: vi.fn(() => true) }));
vi.mock('./own-session', () => session);

const { onDeviceChange } = await import('./device-changes');
const { afterWrites, writeOnDevice } = await import('./device-write');
const USER = '0194f3a2-7c1e-7d3b-9a4f-2b6c8d0e1f20';

describe('4.4.4 writes on this device', () => {
  it("opens the user's database, hands the task an engine, then stops it and closes", async () => {
    const task = vi.fn(() => Promise.resolve('done'));
    expect(await writeOnDevice(USER, task)).toBe('done');
    expect(sync.openSyncDatabase).toHaveBeenCalledWith(USER);
    const engine = sync.engines.at(-1);
    const db = sync.openSyncDatabase.mock.results.at(-1)?.value as { close: () => void };
    expect(task).toHaveBeenCalledWith({ db, engine });
    expect(engine?.stop).toHaveBeenCalled();
    expect(engine?.idle).toHaveBeenCalled();
    expect(db.close).toHaveBeenCalled();
  });

  it('runs one write at a time, in order, and a failed one neither blocks the next nor stays open', async () => {
    const order: string[] = [];
    let release: () => void = () => undefined;
    const first = writeOnDevice(
      USER,
      () =>
        new Promise<void>((resolve) => {
          order.push('first starts');
          release = () => {
            order.push('first ends');
            resolve();
          };
        }),
    );
    const failing = writeOnDevice(USER, () => {
      order.push('second');
      return Promise.reject(new Error('refused'));
    });
    const third = writeOnDevice(USER, () => {
      order.push('third');
      return Promise.resolve();
    });
    await vi.waitFor(() => {
      expect(order).toEqual(['first starts']);
    });
    release();
    await first;
    await expect(failing).rejects.toThrow('refused');
    await third;
    expect(order).toEqual(['first starts', 'first ends', 'second', 'third']);
    const db = sync.openSyncDatabase.mock.results.at(-2)?.value as { close: () => void };
    expect(db.close).toHaveBeenCalled();
  });

  it('4.4.9 a task that waits for the server starts after the writes before it, and holds up none', async () => {
    const order: string[] = [];
    const note = (what: string) => () => {
      order.push(what);
      return Promise.resolve();
    };
    const answer = later();
    const before = writeOnDevice(USER, note('before'));
    const push = afterWrites(USER, async () => {
      order.push('push');
      await answer.promise;
      order.push('answered');
    });
    await writeOnDevice(USER, note('after'));
    await before;
    expect(order).toEqual(['before', 'push', 'after']);
    answer.settle(undefined);
    await push;
    expect(order.at(-1)).toBe('answered');
  });

  it('tells the page of each write, also of one that failed after saving some of its rows', async () => {
    const heard = vi.fn();
    const stop = onDeviceChange(heard);
    await writeOnDevice(USER, () => Promise.resolve());
    expect(heard).toHaveBeenCalledTimes(1);
    await expect(writeOnDevice(USER, () => Promise.reject(new Error('full')))).rejects.toThrow();
    expect(heard).toHaveBeenCalledTimes(2);
    stop();
    await writeOnDevice(USER, () => Promise.resolve());
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('closes the database also when a run of its engine failed', async () => {
    const failure = new Error('run failed');
    const write = writeOnDevice(USER, () => {
      sync.engines.at(-1)?.idle.mockRejectedValueOnce(failure);
      return Promise.resolve();
    });
    await expect(write).rejects.toBe(failure);
    const db = sync.openSyncDatabase.mock.results.at(-1)?.value as { close: () => void };
    expect(db.close).toHaveBeenCalled();
  });

  it("4.4.9 a page that isn't the signed-in student's opens nothing and saves nothing", async () => {
    session.holdsSession.mockReturnValueOnce(false);
    const opened = sync.openSyncDatabase.mock.calls.length;
    const task = vi.fn(() => Promise.resolve());
    await expect(writeOnDevice(USER, task)).rejects.toThrow('signed-in');
    expect(session.holdsSession).toHaveBeenCalledWith(USER);
    expect(task).not.toHaveBeenCalled();
    expect(sync.openSyncDatabase).toHaveBeenCalledTimes(opened);
  });
});
