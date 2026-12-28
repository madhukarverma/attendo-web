import { Dexie } from 'dexie';
import { describe, expect, test } from 'vitest';
import { createSyncEngine } from './engine';
import { clearLocalData, prepareSignOut, UnsyncedError } from './sign-out';
import { FakeSyncServer } from './test-support/fake-server';
import { freshDatabase, movableClock, subjectInput, USER } from './test-support/rows';

function setup() {
  const clock = movableClock();
  const db = freshDatabase();
  const server = new FakeSyncServer(USER, clock);
  const environment = {
    isOnline: () => true,
    isVisible: () => true,
    on: () => () => undefined,
  };
  const engine = createSyncEngine({ db, transport: server, clock, environment });
  return { clock, db, server, engine };
}

describe('4.4.9 sign-out', () => {
  test('pushes what is waiting first, and then has nothing to warn about', async () => {
    const { engine, server, clock } = setup();
    await engine.save('subjects', subjectInput({}, clock));
    expect(await prepareSignOut(engine)).toEqual({ unsynced: 0, warning: null });
    expect(server.pushCalls).toHaveLength(1);
    engine.stop();
  });

  test('warns with SYNC-205 when changes could not be pushed', async () => {
    const { engine, server, clock } = setup();
    server.failWith = 'SYNC-201';
    await engine.save('subjects', subjectInput({}, clock));
    expect(await prepareSignOut(engine)).toEqual({ unsynced: 1, warning: 'SYNC-205' });
    engine.stop();
  });

  test('counts refused changes in outbox_dead as unsynced too', async () => {
    const { engine, db, clock } = setup();
    await engine.save('subjects', subjectInput({}, clock));
    const [entry] = await db.outbox.toArray();
    if (entry?.seq !== undefined) {
      await db.outbox.delete(entry.seq);
      await db.outbox_dead.add({ ...entry, seq: entry.seq, failedAt: clock.now().toISOString() });
    }
    expect(await prepareSignOut(engine)).toEqual({ unsynced: 1, warning: 'SYNC-205' });
    engine.stop();
  });

  test('clearing waits for a sync already going, then removes the database', async () => {
    const { engine, db, server, clock } = setup();
    await engine.save('subjects', subjectInput({}, clock));
    const going = engine.sync();
    await clearLocalData(engine, db, 0);
    await going;

    expect(server.pushCalls).toHaveLength(1);
    expect(await Dexie.exists(db.name)).toBe(false);
  });

  test('clearing removes the database even when the run going fails', async () => {
    const clock = movableClock();
    const db = freshDatabase();
    const broken = {
      push: () => Promise.reject(new Error('bug')),
      pull: () => Promise.reject(new Error('bug')),
    };
    const environment = { isOnline: () => true, isVisible: () => true, on: () => () => undefined };
    const engine = createSyncEngine({ db, transport: broken, clock, environment });
    await engine.save('subjects', subjectInput({}, clock));
    const going = engine.sync();

    await clearLocalData(engine, db, 1);
    await expect(going).rejects.toThrow('bug');
    expect(await Dexie.exists(db.name)).toBe(false);
  });

  test('SYNC-205 clearing removes no more changes than the student has agreed to lose', async () => {
    const { engine, db, server, clock } = setup();
    server.failWith = 'SYNC-201';
    await engine.save('subjects', subjectInput({}, clock));
    expect(await prepareSignOut(engine)).toEqual({ unsynced: 1, warning: 'SYNC-205' });
    // Saved after the student was asked.
    await engine.save('subjects', subjectInput({}, clock));
    const refused = clearLocalData(engine, db, 1);
    await expect(refused).rejects.toBeInstanceOf(UnsyncedError);
    await expect(refused).rejects.toHaveProperty('unsynced', 2);
    expect(await db.outbox.count()).toBe(2);

    await clearLocalData(engine, db, 2);
    expect(await Dexie.exists(db.name)).toBe(false);
  });
});
