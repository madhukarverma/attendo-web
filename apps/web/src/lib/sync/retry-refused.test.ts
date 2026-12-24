import 'fake-indexeddb/auto';
import { openSyncDatabase, type DeadEntry } from '@attendo/sync';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./own-session', () => ({ holdsSession: () => true }));
vi.mock('../supabase/browser', () => ({ createSupabaseBrowserClient: () => ({}) }));

const { onDeviceChange } = await import('./device-changes');
const { retryRefused } = await import('./retry-refused');
const USER = '0194f3a2-7c1e-7d3b-9a4f-2b6c8d0e1f20';

afterEach(async () => {
  await openSyncDatabase(USER).delete();
});

describe('4.4.5 "Retry" on the banner', () => {
  it('SYNC-204 the changes set aside wait again, in their order, and the page hears of it', async () => {
    const heard = vi.fn();
    const stop = onDeviceChange(heard);
    const db = openSyncDatabase(USER);
    for (const seq of [7, 3]) {
      const entry = { seq, opId: `op-${String(seq)}`, table: 'subjects', rowId: 'a', attempts: 5 };
      await db.outbox_dead.add({ ...entry, code: 'SYNC-203' } as unknown as DeadEntry);
    }
    await retryRefused(USER);
    expect((await db.outbox.orderBy('seq').toArray()).map(({ opId }) => opId)).toEqual([
      'op-3',
      'op-7',
    ]);
    expect(await db.outbox_dead.count()).toBe(0);
    expect(heard).toHaveBeenCalled();
    stop();
    db.close();
  });
});
