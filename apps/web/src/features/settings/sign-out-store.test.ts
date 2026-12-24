import { describe, expect, it, vi } from 'vitest';

// Sign-out's device steps (spec 4.4.9) go through the sync package: the final push with its
// check, and deleting the database; the check always closes what it opened.

const sync = vi.hoisted(() => {
  const engine = { stop: vi.fn(), idle: vi.fn(() => Promise.resolve()) };
  const db = { close: vi.fn() };
  return {
    engine,
    db,
    browserEnvironment: vi.fn(() => ({})),
    createRpcTransport: vi.fn(() => ({})),
    createSyncEngine: vi.fn(() => engine),
    openSyncDatabase: vi.fn(() => db),
    prepareSignOut: vi.fn(),
    clearLocalData: vi.fn(() => Promise.resolve()),
  };
});
vi.mock('@attendo/sync', () => sync);
vi.mock('../../lib/supabase/browser', () => ({ createSupabaseBrowserClient: () => ({}) }));
vi.mock('../../lib/sync/own-session', () => ({ holdsSession: () => true }));

const { checkSignOut, clearDevice } = await import('./sign-out-store');
const { writeOnDevice } = await import('../../lib/sync/device-write');

describe('4.4.9 sign-out on this device', () => {
  it('SYNC-205 the check pushes, reports what would be lost, then stops and closes', async () => {
    sync.prepareSignOut.mockResolvedValue({ unsynced: 2, warning: 'SYNC-205' });
    expect(await checkSignOut('user-1')).toEqual({ unsynced: 2, warning: 'SYNC-205' });
    expect(sync.openSyncDatabase).toHaveBeenCalledWith('user-1');
    expect(sync.prepareSignOut).toHaveBeenCalledWith(sync.engine);
    expect(sync.engine.stop).toHaveBeenCalled();
    expect(sync.db.close).toHaveBeenCalled();
  });

  it('a check that fails still closes the database', async () => {
    vi.clearAllMocks();
    sync.prepareSignOut.mockRejectedValue(new Error('blocked'));
    await expect(checkSignOut('user-1')).rejects.toThrow('blocked');
    expect(sync.engine.stop).toHaveBeenCalled();
    expect(sync.db.close).toHaveBeenCalled();
  });

  it('the check waits for a write still queued on this page, so its push takes the write along', async () => {
    const order: string[] = [];
    let started!: () => void;
    const writeStarted = new Promise<void>((resolve) => (started = resolve));
    let release!: () => void;
    const write = writeOnDevice('user-1', async () => {
      started();
      await new Promise<void>((resolve) => (release = resolve));
      order.push('write');
    });
    sync.prepareSignOut.mockImplementation(() => {
      order.push('check');
      return Promise.resolve({ unsynced: 0 });
    });
    const check = checkSignOut('user-1');
    await writeStarted;
    expect(sync.prepareSignOut).not.toHaveBeenCalled();
    release();
    await Promise.all([write, check]);
    expect(order).toEqual(['write', 'check']);
  });

  it("clearing deletes the user's device database through the sync package", async () => {
    await clearDevice('user-1');
    expect(sync.clearLocalData).toHaveBeenCalledWith(sync.engine, sync.db);
  });
});
