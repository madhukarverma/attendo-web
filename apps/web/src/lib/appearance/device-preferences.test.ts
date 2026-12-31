import { userPreferencesDefaults } from '@attendo/db';
import { describe, expect, it, vi } from 'vitest';

// The preferences row on this device (6.1, 4.4.4): a change is saved through the engine, from the
// stored row or, the first time, the column defaults.

const sync = vi.hoisted(() => {
  const engine = { save: vi.fn(), stop: vi.fn(), idle: vi.fn(() => Promise.resolve()) };
  const db = { close: vi.fn(), user_preferences: { get: vi.fn() } };
  return {
    engine,
    db,
    browserEnvironment: vi.fn(() => ({})),
    createRpcTransport: vi.fn(() => ({})),
    createSyncEngine: vi.fn(() => engine),
    openSyncDatabase: vi.fn(() => db),
    hasPulled: vi.fn(() => Promise.resolve(true)),
  };
});
vi.mock('@attendo/sync', () => sync);
vi.mock('../supabase/browser', () => ({ createSupabaseBrowserClient: () => ({}) }));
vi.mock('../sync/own-session', () => ({ holdsSession: () => true }));

const { savePreferences } = await import('./device-preferences');

const USER = '0194f3a2-7c1e-7d3b-9a4f-2b6c8d0e1f20';

describe('SET-F-010 the preferences row on this device', () => {
  it('6.1 the first change starts from the column defaults, keyed by the user', async () => {
    sync.db.user_preferences.get.mockResolvedValue(undefined);
    await savePreferences(USER, { theme: 'dark' });
    expect(sync.engine.save).toHaveBeenCalledWith('user_preferences', {
      ...userPreferencesDefaults(),
      theme: 'dark',
      id: USER,
      user_id: USER,
      deleted_at: null,
    });
    // The running tab pushes: this engine stops at once, which also drops its push timer.
    expect(sync.engine.stop).toHaveBeenCalled();
    expect(sync.db.close).toHaveBeenCalled();
  });

  it('4.4.4 refuses while the device hasn’t heard whether the student has a row', async () => {
    vi.clearAllMocks();
    sync.db.user_preferences.get.mockResolvedValue(undefined);
    sync.hasPulled.mockResolvedValueOnce(false);
    await expect(savePreferences(USER, { theme: 'dark' })).rejects.toThrow('yet');
    expect(sync.engine.save).not.toHaveBeenCalled();
    expect(sync.db.close).toHaveBeenCalled();
  });

  it('a later change keeps the rest of the stored row', async () => {
    const storedRow = {
      ...userPreferencesDefaults(),
      theme: 'light',
      id: USER,
      user_id: USER,
      deleted_at: null,
      client_updated_at: '2026-12-01T10:00:00.000Z',
      sync_seq: 7,
    };
    sync.db.user_preferences.get.mockResolvedValue(storedRow);
    await savePreferences(USER, { motion_mode: 'none' });
    expect(sync.engine.save).toHaveBeenLastCalledWith('user_preferences', {
      ...storedRow,
      motion_mode: 'none',
    });
  });

  it('a deleted row starts again from the defaults', async () => {
    sync.db.user_preferences.get.mockResolvedValue({
      ...userPreferencesDefaults(),
      theme: 'light',
      id: USER,
      user_id: USER,
      deleted_at: '2026-12-01T10:00:00.000Z',
    });
    await savePreferences(USER, { theme: 'dark' });
    expect(sync.engine.save).toHaveBeenLastCalledWith('user_preferences', {
      ...userPreferencesDefaults(),
      theme: 'dark',
      id: USER,
      user_id: USER,
      deleted_at: null,
    });
  });

  it('two quick changes run one after another, the second reading what the first wrote', async () => {
    vi.clearAllMocks();
    const rows: Record<string, unknown>[] = [];
    sync.db.user_preferences.get.mockImplementation(() => Promise.resolve(rows.at(-1)));
    sync.engine.save.mockImplementation((_table: string, row: Record<string, unknown>) => {
      rows.push(row);
      return Promise.resolve(row);
    });
    await Promise.all([
      savePreferences(USER, { theme: 'dark' }),
      savePreferences(USER, { motion_mode: 'none' }),
    ]);
    expect(rows.at(-1)).toMatchObject({ theme: 'dark', motion_mode: 'none' });
    sync.db.user_preferences.get.mockReset();
    sync.engine.save.mockReset();
  });

  it('a save that fails still stops the engine and closes the database', async () => {
    vi.clearAllMocks();
    sync.db.user_preferences.get.mockResolvedValue(undefined);
    sync.engine.save.mockRejectedValueOnce(new Error('invalid'));
    await expect(savePreferences(USER, { theme: 'dark' })).rejects.toThrow('invalid');
    expect(sync.engine.stop).toHaveBeenCalled();
    expect(sync.db.close).toHaveBeenCalled();
  });
});
