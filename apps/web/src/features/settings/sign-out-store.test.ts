import { beforeEach, describe, expect, it, vi } from 'vitest';
import { later } from '../../test/later';

// Sign-out's device steps (spec 4.4.9) go through the sync package: the final push with its check,
// then deleting the database once sync has stopped in every tab, and the pages kept for offline use.
// Never more than the student has agreed to lose goes with it, and nothing on this page makes the
// database again.

const sync = vi.hoisted(() => {
  const engine = { stop: vi.fn(), idle: vi.fn(() => Promise.resolve()) };
  const db = { close: vi.fn() };
  class UnsyncedError extends Error {
    constructor(readonly unsynced: number) {
      super('unsynced');
    }
  }
  return {
    engine,
    db,
    UnsyncedError,
    browserEnvironment: vi.fn(() => ({})),
    createRpcTransport: vi.fn(() => ({})),
    createSyncEngine: vi.fn(() => engine),
    openSyncDatabase: vi.fn(() => db),
    prepareSignOut: vi.fn(),
    clearLocalData: vi.fn(),
  };
});
vi.mock('@attendo/sync', () => sync);
vi.mock('../../lib/supabase/browser', () => ({ createSupabaseBrowserClient: () => ({}) }));
const page = vi.hoisted(() => ({ closed: false }));
vi.mock('../../lib/sync/own-session', () => ({
  holdsSession: () => !page.closed,
  closePage: () => {
    page.closed = true;
  },
}));

const forgetPages = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock('../../lib/pwa/forget-pages', () => ({ forgetPages }));

const { leaveDevice } = await import('./sign-out-store');
const { writeOnDevice } = await import('../../lib/sync/device-write');

const device = {
  userId: 'user-1',
  generation: 0,
  sync: vi.fn(),
  retry: vi.fn(),
  leave: vi.fn((clear: () => Promise<void>) => clear()),
  rejoin: vi.fn(),
};

beforeEach(() => {
  vi.clearAllMocks();
  page.closed = false;
  sync.prepareSignOut.mockResolvedValue({ unsynced: 0, warning: null });
  sync.clearLocalData.mockResolvedValue(undefined);
});

/** A mark, say, that a screen saves. */
function save(saved: () => void = () => undefined): Promise<void> {
  return writeOnDevice('user-1', () => {
    saved();
    return Promise.resolve();
  });
}

describe('4.4.9 sign-out on this device', () => {
  it('deletes the database after the final push, once sync has stopped, and closes the page', async () => {
    const stopped = later();
    device.leave.mockImplementationOnce(async (clear) => {
      await stopped.promise;
      await clear();
    });
    const done = leaveDevice(device, 0);
    await vi.waitFor(() => {
      expect(device.leave).toHaveBeenCalledTimes(1);
    });
    expect(sync.openSyncDatabase).toHaveBeenCalledWith('user-1');
    expect(sync.prepareSignOut).toHaveBeenCalledExactlyOnceWith(sync.engine);
    expect(sync.clearLocalData).not.toHaveBeenCalled();
    const kept = later();
    forgetPages.mockReturnValueOnce(kept.promise);
    const over = vi.fn();
    void done.then(over);
    stopped.settle(undefined);
    await vi.waitFor(() => {
      expect(forgetPages).toHaveBeenCalledTimes(1);
    });
    expect(sync.clearLocalData).toHaveBeenCalledExactlyOnceWith(sync.engine, sync.db, 0);
    // The session ends only after this, once the device has forgotten the student.
    expect(over).not.toHaveBeenCalled();
    kept.settle(undefined);
    expect(await done).toBe(0);
    // From now on a late save can't make the database again.
    await expect(save()).rejects.toThrow();
    expect(device.rejoin).not.toHaveBeenCalled();
  });

  it('SYNC-205 changes the final push left behind stand in the way, and nothing stops', async () => {
    sync.prepareSignOut.mockResolvedValue({ unsynced: 2, warning: 'SYNC-205' });
    expect(await leaveDevice(device, 0)).toBe(2);
    expect(device.leave).not.toHaveBeenCalled();
    expect(forgetPages).not.toHaveBeenCalled();
    expect(sync.engine.stop).toHaveBeenCalled();
    expect(sync.db.close).toHaveBeenCalled();
    await save();
  });

  it('4.4.4 what the student saves while the final push still goes waits for nothing', async () => {
    const pushed = later<{ unsynced: number; warning: 'SYNC-205' | null }>();
    sync.prepareSignOut.mockReturnValue(pushed.promise);
    const done = leaveDevice(device, 0);
    await vi.waitFor(() => {
      expect(sync.prepareSignOut).toHaveBeenCalledTimes(1);
    });
    await save();
    pushed.settle({ unsynced: 1, warning: 'SYNC-205' });
    expect(await done).toBe(1);
  });

  it('SYNC-205 once the student has agreed to lose them, nothing is pushed again', async () => {
    expect(await leaveDevice(device, 2)).toBe(0);
    expect(sync.prepareSignOut).not.toHaveBeenCalled();
    expect(sync.clearLocalData).toHaveBeenCalledExactlyOnceWith(sync.engine, sync.db, 2);
  });

  it('SYNC-205 a change saved in the last moment stands in the way too, and sync starts again', async () => {
    sync.clearLocalData.mockRejectedValue(new sync.UnsyncedError(1));
    expect(await leaveDevice(device, 0)).toBe(1);
    expect(device.rejoin).toHaveBeenCalledTimes(1);
    await save();
  });

  it('takes its turn among this page’s writes: one before it counts, and one after it is refused', async () => {
    const order: string[] = [];
    const written = later();
    sync.prepareSignOut.mockImplementation(() => {
      order.push('push');
      return Promise.resolve({ unsynced: 0, warning: null });
    });
    sync.clearLocalData.mockImplementation(() => {
      order.push('clear');
      return Promise.resolve();
    });
    const saves: Promise<unknown>[] = [
      writeOnDevice('user-1', async () => {
        await written.promise;
        order.push('before the push');
      }),
    ];
    device.leave.mockImplementationOnce((clear) => {
      saves.push(save(() => order.push('before the end')));
      const cleared = clear();
      saves.push(save(() => order.push('too late')).catch(() => order.push('refused')));
      return cleared;
    });
    const done = leaveDevice(device, 0);
    await new Promise((soon) => setTimeout(soon, 5));
    expect(order).toEqual([]);
    written.settle(undefined);
    expect(await done).toBe(0);
    await Promise.all(saves);
    expect(order).toEqual(['before the push', 'push', 'before the end', 'clear', 'refused']);
  });

  it.each([
    ['the final push', () => sync.prepareSignOut, 0],
    ['deleting', () => sync.clearLocalData, 1],
  ])('SYS-900 %s fails: the page goes on, with sync as before', async (_step, broken, rejoins) => {
    broken().mockRejectedValue(new Error('blocked'));
    await expect(leaveDevice(device, 0)).rejects.toThrow('blocked');
    expect(sync.db.close).toHaveBeenCalled();
    expect(device.rejoin).toHaveBeenCalledTimes(rejoins);
    await save();
  });
});
