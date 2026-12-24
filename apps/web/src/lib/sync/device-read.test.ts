import { beforeEach, describe, expect, it, vi } from 'vitest';

// Spec 4.4.4, 4.4.9: whatever a screen follows on this device, the database is opened only for the
// signed-in student, and closed with the screen.

const sync = vi.hoisted(() => {
  const db = { close: vi.fn() };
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

describe('4.4.4 following the data on this device', () => {
  it("opens the student's database, follows it, and closes it once that has stopped", () => {
    const stop = vi.fn(() => {
      expect(sync.db.close).not.toHaveBeenCalled();
    });
    const follow = vi.fn(() => stop);
    const unfollow = followDevice(USER, follow);
    expect(sync.openSyncDatabase).toHaveBeenCalledWith(USER);
    expect(follow).toHaveBeenCalledWith(sync.db);
    expect(stop).not.toHaveBeenCalled();
    unfollow();
    expect(stop).toHaveBeenCalledTimes(1);
    expect(sync.db.close).toHaveBeenCalledTimes(1);
  });

  it("4.4.9 opens nothing on a page that isn't the signed-in student's", () => {
    session.holdsSession.mockReturnValueOnce(false);
    const follow = vi.fn(() => () => undefined);
    const unfollow = followDevice(USER, follow);
    expect(session.holdsSession).toHaveBeenCalledWith(USER);
    expect(follow).not.toHaveBeenCalled();
    expect(sync.openSyncDatabase).not.toHaveBeenCalled();
    expect(unfollow).not.toThrow();
  });
});
