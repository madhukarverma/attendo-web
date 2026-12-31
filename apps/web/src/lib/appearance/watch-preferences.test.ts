import { userPreferencesDefaults } from '@attendo/db';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The preferences row on this device (6.1), followed into the copies of the appearance and of
// Home's cards.

const sync = vi.hoisted(() => {
  const db = { open: vi.fn(() => Promise.resolve()), isOpen: vi.fn(() => true), close: vi.fn() };
  return { db, unwatch: vi.fn(), openSyncDatabase: vi.fn(() => db), watchRow: vi.fn() };
});
vi.mock('@attendo/sync', () => sync);
vi.mock('../sync/own-session', () => ({ holdsSession: () => true }));
const appearance = vi.hoisted(() => ({ mirrorPreferences: vi.fn() }));
vi.mock('./appearance', () => appearance);
const home = vi.hoisted(() => ({ mirrorHomeLayout: vi.fn() }));
vi.mock('./home-layout', () => home);

const { watchPreferences } = await import('./watch-preferences');

const USER = '0194f3a2-7c1e-7d3b-9a4f-2b6c8d0e1f20';

let stop: () => void = () => undefined;

beforeEach(() => {
  vi.clearAllMocks();
  sync.watchRow.mockReturnValue(sync.unwatch);
});
afterEach(() => {
  stop();
});

/** Follows the row. The returned function: the device has read it, before or after the first pull. */
async function follow(report = vi.fn()) {
  stop = watchPreferences(USER, report);
  await vi.waitFor(() => {
    expect(sync.watchRow).toHaveBeenCalledWith(
      sync.db,
      'user_preferences',
      USER,
      expect.any(Function),
      report,
    );
  });
  return sync.watchRow.mock.lastCall?.[3] as (row: unknown, pulled: boolean) => void;
}

describe('6.1 the preferences row on this device', () => {
  it('SET-F-010 HOME-F-002 is followed into both copies, and the database closed when stopped', async () => {
    const tell = await follow();
    expect(sync.openSyncDatabase).toHaveBeenCalledWith(USER);
    const row = {
      ...userPreferencesDefaults(),
      home_layout: { order: ['exams'], hidden: [] },
      deleted_at: null,
    };
    tell(row, false);
    expect(appearance.mirrorPreferences).toHaveBeenCalledExactlyOnceWith(row);
    expect(home.mirrorHomeLayout).toHaveBeenCalledExactlyOnceWith(USER, row.home_layout);
    stop();
    expect(sync.unwatch).toHaveBeenCalled();
    expect(sync.db.close).toHaveBeenCalled();
    // From then on this page can't know the row.
    expect(home.mirrorHomeLayout).toHaveBeenLastCalledWith(USER, null);
  });

  it('HOME-F-002 without a row Home is 6.6’s, but not before the first pull has said so', async () => {
    const tell = await follow();
    tell(undefined, false);
    expect(home.mirrorHomeLayout).toHaveBeenLastCalledWith(USER, null);
    const first = userPreferencesDefaults().home_layout;
    tell(undefined, true);
    expect(home.mirrorHomeLayout).toHaveBeenLastCalledWith(USER, first);
    const removed = { ...userPreferencesDefaults(), deleted_at: '2026-09-15T00:00:00Z' };
    tell({ ...removed, home_layout: { order: ['exams'], hidden: [] } }, true);
    expect(home.mirrorHomeLayout).toHaveBeenLastCalledWith(USER, first);
  });

  it("SET-F-010 reports a database that can't be opened", async () => {
    const error = new Error('Internal error opening backing store');
    sync.db.open.mockRejectedValueOnce(error);
    const report = vi.fn();
    stop = watchPreferences(USER, report);
    await vi.waitFor(() => {
      expect(report).toHaveBeenCalledExactlyOnceWith(error);
    });
  });
});
