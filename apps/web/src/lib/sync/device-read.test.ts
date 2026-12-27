import { beforeEach, describe, expect, it, vi } from 'vitest';

// Spec 4.4.4, 4.4.9: whatever a screen follows on this device, the database is opened only for the
// signed-in student, and closed with the screen.

const sync = vi.hoisted(() => {
  const db = { open: vi.fn(() => Promise.resolve()), close: vi.fn() };
  return { db, openSyncDatabase: vi.fn(() => db) };
});
vi.mock('@attendo/sync', () => sync);
const session = vi.hoisted(() => ({ holdsSession: vi.fn(() => true) }));
vi.mock('./own-session', () => session);

const { followDevice } = await import('./device-read');
const USER = '0194f3a2-7c1e-7d3b-9a4f-2b6c8d0e1f20';

beforeEach(() => {
  vi.clearAllMocks();
});

/** Whatever was still on its way once `open()` had its answer. */
const settled = () => new Promise((resolve) => setImmediate(resolve));

describe('4.4.4 following the data on this device', () => {
  it("opens the student's database, follows it, and closes it once that has stopped", async () => {
    const stop = vi.fn(() => {
      expect(sync.db.close).not.toHaveBeenCalled();
    });
    const follow = vi.fn(() => stop);
    const onError = vi.fn();
    const unfollow = followDevice(USER, follow, onError);
    expect(sync.openSyncDatabase).toHaveBeenCalledWith(USER);
    await settled();
    expect(follow).toHaveBeenCalledExactlyOnceWith(sync.db);
    expect(stop).not.toHaveBeenCalled();
    unfollow();
    expect(stop).toHaveBeenCalledTimes(1);
    expect(sync.db.close).toHaveBeenCalledTimes(1);
    expect(onError).not.toHaveBeenCalled();
  });

  it("9.12 says when the database can't be opened, instead of waiting for ever", async () => {
    const error = new Error('Internal error opening backing store');
    sync.db.open.mockRejectedValueOnce(error);
    const follow = vi.fn(() => () => undefined);
    const onError = vi.fn();
    const unfollow = followDevice(USER, follow, onError);
    await settled();
    expect(onError).toHaveBeenCalledExactlyOnceWith(error);
    expect(follow).not.toHaveBeenCalled();
    unfollow();
    expect(sync.db.close).toHaveBeenCalledTimes(1);
  });

  it('follows nothing, and says nothing, once stopped before the database was open', async () => {
    const follow = vi.fn(() => () => undefined);
    const onError = vi.fn();
    followDevice(USER, follow, onError)();
    // Closing a database that is still opening makes `open()` fail.
    sync.db.open.mockRejectedValueOnce(new Error('db.open() was cancelled'));
    followDevice(USER, follow, onError)();
    await settled();
    expect(sync.db.close).toHaveBeenCalledTimes(2);
    expect(follow).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  });

  it("4.4.9 opens nothing on a page that isn't the signed-in student's", async () => {
    session.holdsSession.mockReturnValueOnce(false);
    const follow = vi.fn(() => () => undefined);
    const unfollow = followDevice(USER, follow, vi.fn());
    expect(session.holdsSession).toHaveBeenCalledWith(USER);
    await settled();
    expect(follow).not.toHaveBeenCalled();
    expect(sync.openSyncDatabase).not.toHaveBeenCalled();
    expect(unfollow).not.toThrow();
  });
});
