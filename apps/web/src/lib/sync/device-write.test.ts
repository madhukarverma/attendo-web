import { describe, expect, it, vi } from 'vitest';

// Spec 4.4.4: a screen's write goes through an engine of its own that stops at once (the running
// tab pushes), one write at a time, and the database closes whatever happens.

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

const { writeOnDevice } = await import('./device-write');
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
});
