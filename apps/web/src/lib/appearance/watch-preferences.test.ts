import { expect, it, vi } from 'vitest';

// The preferences row on this device (6.1), followed into the appearance copy.

const sync = vi.hoisted(() => {
  const db = { open: vi.fn(() => Promise.resolve()), close: vi.fn() };
  return { db, unwatch: vi.fn(), openSyncDatabase: vi.fn(() => db), watchRow: vi.fn() };
});
vi.mock('@attendo/sync', () => sync);
vi.mock('../sync/own-session', () => ({ holdsSession: () => true }));
const appearance = vi.hoisted(() => ({ mirrorPreferences: vi.fn() }));
vi.mock('./appearance', () => appearance);

const { watchPreferences } = await import('./watch-preferences');

const USER = '0194f3a2-7c1e-7d3b-9a4f-2b6c8d0e1f20';

it('SET-F-010 follows the row into the appearance copy, and closes the database when stopped', async () => {
  sync.watchRow.mockReturnValue(sync.unwatch);
  const report = vi.fn();
  const stop = watchPreferences(USER, report);
  expect(sync.openSyncDatabase).toHaveBeenCalledWith(USER);
  await vi.waitFor(() => {
    expect(sync.watchRow).toHaveBeenCalledWith(
      sync.db,
      'user_preferences',
      USER,
      appearance.mirrorPreferences,
      report,
    );
  });
  stop();
  expect(sync.unwatch).toHaveBeenCalled();
  expect(sync.db.close).toHaveBeenCalled();
});

it("SET-F-010 reports a database that can't be opened", async () => {
  const error = new Error('Internal error opening backing store');
  sync.db.open.mockRejectedValueOnce(error);
  const report = vi.fn();
  watchPreferences(USER, report);
  await vi.waitFor(() => {
    expect(report).toHaveBeenCalledExactlyOnceWith(error);
  });
});
