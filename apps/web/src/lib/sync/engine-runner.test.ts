import type { SyncSnapshot } from '@attendo/sync';
import { describe, expect, it, vi } from 'vitest';

// The tab that holds the lock starts the engine on the user's own device database, with the
// browser client's session, and stops it in the order packages/sync asks: stop, idle, close.

const calls: string[] = [];
const snapshot: SyncSnapshot = { chip: { state: 'saved' }, pending: 0, dead: 0, lastError: null };
const db = { close: vi.fn(() => calls.push('close')) };
const engine = {
  subscribe: vi.fn(() => () => calls.push('unsubscribe')),
  start: vi.fn(() => calls.push('start')),
  stop: vi.fn(() => calls.push('stop')),
  idle: vi.fn(() => {
    calls.push('idle');
    return Promise.resolve();
  }),
  snapshot: vi.fn(() => Promise.resolve(snapshot)),
  sync: vi.fn(() => {
    calls.push('sync');
    return Promise.resolve();
  }),
  changed: vi.fn(() => {
    calls.push('changed');
    return Promise.resolve();
  }),
};
const sync = vi.hoisted(() => ({
  openSyncDatabase: vi.fn(),
  createSyncEngine: vi.fn(),
  createRpcTransport: vi.fn(() => 'transport'),
  browserEnvironment: vi.fn(() => 'environment'),
}));
vi.mock('@attendo/sync', () => sync);
vi.mock('../supabase/browser', () => ({ createSupabaseBrowserClient: () => 'client' }));
vi.mock('./own-session', () => ({ holdsSession: () => true }));

const { runEngine } = await import('./engine-runner');
const { sessionUserId } = await import('../supabase/session-user');

describe('4.4.7 the engine in the leading tab', () => {
  it('opens the user database, starts, reports, and stops in order', async () => {
    sync.openSyncDatabase.mockReturnValue(db);
    sync.createSyncEngine.mockReturnValue(engine);
    const onSnapshot = vi.fn();
    const running = await runEngine('user-1', onSnapshot);
    expect(sync.openSyncDatabase).toHaveBeenCalledWith('user-1');
    // 4.4.9: the transport compares the database's student with the session's before each call.
    expect(sync.createRpcTransport).toHaveBeenCalledWith('client', {
      userId: 'user-1',
      sessionUserId,
    });
    expect(sync.createSyncEngine).toHaveBeenCalledWith(
      expect.objectContaining({ db, transport: 'transport', environment: 'environment' }),
    );
    expect(engine.subscribe).toHaveBeenCalledWith(onSnapshot);
    expect(onSnapshot).toHaveBeenCalledWith(snapshot);
    await running.sync();
    await running.changed();
    await running.stop();
    expect(calls).toEqual(['start', 'sync', 'changed', 'unsubscribe', 'stop', 'idle', 'close']);
  });

  it('stops the engine and closes the database when the first report throws', async () => {
    calls.length = 0;
    sync.openSyncDatabase.mockReturnValue(db);
    sync.createSyncEngine.mockReturnValue(engine);
    const failure = new Error('report failed');
    const onSnapshot = vi.fn(() => {
      throw failure;
    });
    await expect(runEngine('user-1', onSnapshot)).rejects.toBe(failure);
    expect(calls).toEqual(['start', 'unsubscribe', 'stop', 'idle', 'close']);
  });
});
