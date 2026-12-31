import { userPreferencesDefaults } from '@attendo/db';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The preferences row on this device (6.1), as the shell and the screens that change it hear of it.

const sync = vi.hoisted(() => {
  const db = { open: vi.fn(() => Promise.resolve()), isOpen: vi.fn(() => true), close: vi.fn() };
  return { db, unwatch: vi.fn(), openSyncDatabase: vi.fn(() => db), watchRow: vi.fn() };
});
vi.mock('@attendo/sync', () => sync);
vi.mock('../sync/own-session', () => ({ holdsSession: () => true }));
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

const heard = vi.fn();

/** Follows the row. The returned function: the device has read it, before or after the first pull. */
async function follow(onError = vi.fn()) {
  stop = watchPreferences(USER, USER, heard, onError);
  await vi.waitFor(() => {
    expect(sync.watchRow).toHaveBeenCalledWith(
      sync.db,
      'user_preferences',
      USER,
      expect.any(Function),
      onError,
    );
  });
  return sync.watchRow.mock.lastCall?.[3] as (row: unknown, pulled: boolean) => void;
}

describe('6.1 the preferences row on this device', () => {
  it('SET-F-010 HOME-F-002 is followed, and the database closed when stopped', async () => {
    const tell = await follow();
    expect(sync.openSyncDatabase).toHaveBeenCalledWith(USER);
    const row = {
      ...userPreferencesDefaults(),
      theme: 'dark',
      home_layout: { order: ['exams'], hidden: [] },
      deleted_at: null,
    };
    tell(row, false);
    expect(heard).toHaveBeenCalledExactlyOnceWith(row);
    stop();
    expect(sync.unwatch).toHaveBeenCalled();
    expect(sync.db.close).toHaveBeenCalled();
  });

  it('SET-F-010 HOME-F-002 without a row a student has the defaults, but not before the first pull has said so', async () => {
    const tell = await follow();
    tell(undefined, false);
    expect(heard).not.toHaveBeenCalled();
    const first = { ...userPreferencesDefaults(), deleted_at: null };
    tell(undefined, true);
    expect(heard).toHaveBeenLastCalledWith(first);
    tell({ ...first, theme: 'dark', deleted_at: '2026-09-15T00:00:00Z' }, true);
    expect(heard).toHaveBeenLastCalledWith(first);
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it("SET-F-010 reports a database that can't be opened", async () => {
    const error = new Error('Internal error opening backing store');
    sync.db.open.mockRejectedValueOnce(error);
    const report = vi.fn();
    stop = watchPreferences(USER, USER, heard, report);
    await vi.waitFor(() => {
      expect(report).toHaveBeenCalledExactlyOnceWith(error);
    });
  });
});
