import { Dexie } from 'dexie';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { SyncDatabase } from './db';
import { createSharedCopy, SHARED_COPY_DELAY_MS } from './shared-copy';
import { freshDatabase } from './test-support/rows';

const onError = vi.fn();
let db: SyncDatabase;

beforeEach(() => {
  // IndexedDB runs on setImmediate, which stays real.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  db = freshDatabase();
});
afterEach(async () => {
  vi.useRealTimers();
  onError.mockClear();
  db.close();
  await Dexie.delete(db.name);
});

/** What another page of the app would open with. */
function kept(): Promise<unknown> {
  return createSharedCopy(db, onError).restoreClient();
}

describe('PERF-N-008 the last copy of shared data', () => {
  test('is written a second after the first change, once, with the last one', async () => {
    const put = vi.spyOn(db.shared, 'put');
    const copy = createSharedCopy<number>(db, onError);
    expect(await copy.restoreClient()).toBeUndefined();
    copy.persistClient(1);
    vi.advanceTimersByTime(SHARED_COPY_DELAY_MS - 1);
    copy.persistClient(2);
    expect(put).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(put).toHaveBeenCalledTimes(1);
    expect(await kept()).toBe(2);

    // The next change starts the next second.
    copy.persistClient(3);
    expect(put).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(SHARED_COPY_DELAY_MS);
    expect(put).toHaveBeenCalledTimes(2);
    expect(await kept()).toBe(3);
  });

  test('is removed when the app can no longer use it', async () => {
    const copy = createSharedCopy<number>(db, onError);
    copy.persistClient(1);
    vi.advanceTimersByTime(SHARED_COPY_DELAY_MS);
    expect(await kept()).toBe(1);
    await copy.removeClient();
    expect(await kept()).toBeUndefined();
  });

  test('4.4.9 stopped, it writes nothing more: neither what waited nor what comes later', async () => {
    const [waiting, idle] = [createSharedCopy<number>(db, onError), createSharedCopy(db, onError)];
    waiting.persistClient(1);
    for (const copy of [waiting, idle]) {
      copy.stop();
      copy.persistClient(2);
    }
    vi.advanceTimersByTime(SHARED_COPY_DELAY_MS * 2);
    expect(await kept()).toBeUndefined();
  });

  test('reports a write that failed', async () => {
    const copy = createSharedCopy<number>(db, onError);
    copy.persistClient(1);
    db.close();
    vi.advanceTimersByTime(SHARED_COPY_DELAY_MS);
    await vi.waitFor(() => {
      expect(onError).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'DatabaseClosedError' }),
      );
    });
  });
});
