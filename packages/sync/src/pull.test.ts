import { newId } from '@attendo/core';
import { describe, expect, test } from 'vitest';
import { saveRow } from './local-write';
import { hasPulled, PULL_PAGE_SIZE, pullChanges, readCursor } from './pull';
import { FakeSyncServer } from './test-support/fake-server';
import {
  freshDatabase,
  movableClock,
  preferencesInput,
  subjectInput,
  USER,
} from './test-support/rows';

function setup() {
  const clock = movableClock();
  const db = freshDatabase();
  const server = new FakeSyncServer(USER, clock);
  return { clock, db, server };
}

describe('4.4.6 pull', () => {
  test('stores the rows of every synced table and keeps max_seq as the cursor', async () => {
    const { clock, db, server } = setup();
    const subject = server.writeAsServer('subjects', subjectInput({}, clock));
    const prefs = server.writeAsServer('user_preferences', preferencesInput({ theme: 'dark' }));

    expect(await pullChanges(db, server)).toEqual({ stored: 2, kept: 0 });
    expect(await db.subjects.get(subject.id)).toEqual(subject);
    expect((await db.user_preferences.get(USER))?.theme).toBe('dark');
    expect(await readCursor(db)).toBe(prefs.sync_seq);
    expect(server.pullCalls).toEqual([{ sinceSeq: 0, limit: PULL_PAGE_SIZE }]);
  });

  test('pages by the cursor, 500 rows a call, until a page is not full', async () => {
    const { clock, db, server } = setup();
    for (let i = 0; i < 1_200; i += 1) server.writeAsServer('subjects', subjectInput({}, clock));

    expect(await pullChanges(db, server)).toEqual({ stored: 1_200, kept: 0 });
    expect(server.pullCalls).toEqual([
      { sinceSeq: 0, limit: 500 },
      { sinceSeq: 500, limit: 500 },
      { sinceSeq: 1_000, limit: 500 },
    ]);
    expect(await db.subjects.count()).toBe(1_200);
    expect(await readCursor(db)).toBe(1_200);
  });

  /** The server, but the connection drops after the first page. */
  function dropsAfterOnePage(server: FakeSyncServer) {
    let pages = 0;
    return {
      push: server.push.bind(server),
      pull: (sinceSeq: number, limit: number) => {
        pages += 1;
        if (pages > 1) server.failWith = 'SYNC-201';
        return server.pull(sinceSeq, limit);
      },
    };
  }

  test('HOME-U-001 a first pull is stored whole, or not at all', async () => {
    const { clock, db, server } = setup();
    for (let i = 0; i < 600; i += 1) server.writeAsServer('subjects', subjectInput({}, clock));
    expect(await hasPulled(db)).toBe(false);

    await expect(pullChanges(db, dropsAfterOnePage(server))).rejects.toMatchObject({
      code: 'SYNC-201',
    });
    expect(await db.subjects.count()).toBe(0);
    expect(await readCursor(db)).toBe(0);
    expect(await hasPulled(db)).toBe(false);

    server.failWith = null;
    expect(await pullChanges(db, server)).toEqual({ stored: 600, kept: 0 });
    expect(await db.subjects.count()).toBe(600);
    expect(await readCursor(db)).toBe(600);
    expect(await hasPulled(db)).toBe(true);
  });

  test('HOME-U-001 a first pull that finds nothing has finished too', async () => {
    const { db, server } = setup();
    expect(await pullChanges(db, server)).toEqual({ stored: 0, kept: 0 });
    expect(await hasPulled(db)).toBe(true);
  });

  test('a later pull keeps the pages it got before the connection dropped', async () => {
    const { clock, db, server } = setup();
    await pullChanges(db, server);
    for (let i = 0; i < 1_200; i += 1) server.writeAsServer('subjects', subjectInput({}, clock));

    await expect(pullChanges(db, dropsAfterOnePage(server))).rejects.toMatchObject({
      code: 'SYNC-201',
    });
    expect(await db.subjects.count()).toBe(500);
    expect(await readCursor(db)).toBe(500);
    server.failWith = null;
    // Two more pages, each stored once.
    expect(await pullChanges(db, server)).toEqual({ stored: 700, kept: 0 });
    expect(await readCursor(db)).toBe(1_200);
  });

  test('a row changed on the server between two pages of a first pull has its newest version', async () => {
    const { clock, db, server } = setup();
    const input = subjectInput({}, clock);
    server.writeAsServer('subjects', { ...input, name: 'Before' });
    for (let i = 0; i < 600; i += 1) server.writeAsServer('subjects', subjectInput({}, clock));
    const changing = {
      push: server.push.bind(server),
      pull: async (sinceSeq: number, limit: number) => {
        const page = await server.pull(sinceSeq, limit);
        if (sinceSeq === 0) server.writeAsServer('subjects', { ...input, name: 'After' });
        return page;
      },
    };
    await pullChanges(db, changing);
    expect((await db.subjects.get(input.id))?.name).toBe('After');
    expect(await db.subjects.count()).toBe(601);
  });

  test('a later pull asks only for what is new since the cursor', async () => {
    const { clock, db, server } = setup();
    server.writeAsServer('subjects', subjectInput({}, clock));
    await pullChanges(db, server);
    const added = server.writeAsServer('subjects', subjectInput({}, clock));

    expect(await pullChanges(db, server)).toEqual({ stored: 1, kept: 0 });
    expect(server.pullCalls[1]).toEqual({ sinceSeq: 1, limit: 500 });
    expect(await db.subjects.get(added.id)).toBeDefined();
  });

  test('includes deleted rows, so a delete on another device reaches this one', async () => {
    const { clock, db, server } = setup();
    const input = subjectInput({}, clock);
    server.writeAsServer('subjects', input);
    await pullChanges(db, server);
    server.writeAsServer('subjects', { ...input, deleted_at: '2026-09-15T04:00:00.000Z' });

    await pullChanges(db, server);
    expect((await db.subjects.get(input.id))?.deleted_at).toBe('2026-09-15T04:00:00.000Z');
  });

  test('a pending local change that is newer wins until it is pushed', async () => {
    const { clock, db, server } = setup();
    const input = subjectInput({}, clock);
    server.writeAsServer('subjects', {
      ...input,
      name: 'Older on the server',
      client_updated_at: '2026-09-15T03:00:00.000Z',
    });
    await saveRow(db, 'subjects', { ...input, name: 'Newer here' }, clock);

    expect(await pullChanges(db, server)).toEqual({ stored: 0, kept: 1 });
    expect((await db.subjects.get(input.id))?.name).toBe('Newer here');
    expect(await readCursor(db)).toBe(1);
  });

  test("of a row's pending changes the newest counts, whatever the order they wait in", async () => {
    const { clock, db, server } = setup();
    const input = subjectInput({}, clock);
    await saveRow(db, 'subjects', { ...input, name: 'Older here' }, clock);
    clock.advance(2_000);
    await saveRow(db, 'subjects', { ...input, name: 'Newer here' }, clock);
    // "Retry" can put an older change behind a newer one.
    const [older] = await db.outbox.orderBy('seq').toArray();
    if (older?.seq === undefined) throw new Error('the change is missing');
    await db.outbox.delete(older.seq);
    await db.outbox.add({ ...older, seq: undefined });
    server.writeAsServer('subjects', {
      ...input,
      name: 'Between the two',
      client_updated_at: '2026-09-15T03:30:01.000Z',
    });

    expect(await pullChanges(db, server)).toEqual({ stored: 0, kept: 1 });
    expect((await db.subjects.get(input.id))?.name).toBe('Newer here');
  });

  test('a newer change from the server replaces an older pending one', async () => {
    const { clock, db, server } = setup();
    const input = subjectInput({}, clock);
    await saveRow(db, 'subjects', { ...input, name: 'Older here' }, clock);
    server.writeAsServer('subjects', {
      ...input,
      name: 'Newer on the server',
      client_updated_at: '2026-09-15T05:00:00+00:00',
    });

    expect(await pullChanges(db, server)).toEqual({ stored: 1, kept: 0 });
    expect((await db.subjects.get(input.id))?.name).toBe('Newer on the server');
  });

  test('skips rows of a table this version does not know, and rows without the sync columns', async () => {
    const { db } = setup();
    const odd = {
      push: () => Promise.resolve([]),
      pull: () =>
        Promise.resolve({
          rows: [
            { table: 'habits', row: { id: newId(), user_id: USER, client_updated_at: 'x' } },
            { table: 'subjects', row: { id: newId() } },
          ],
          maxSeq: 7,
        }),
    };
    expect(await pullChanges(db, odd)).toEqual({ stored: 0, kept: 0 });
    expect(await readCursor(db)).toBe(7);
  });

  test('keeps a column only a newer release knows, and a save of the row leaves it out', async () => {
    const { clock, db, server } = setup();
    const input = subjectInput({}, clock);
    server.writeAsServer('subjects', { ...input, added_by_a_later_migration: true });
    await pullChanges(db, server);

    const stored = await db.subjects.get(input.id);
    if (!stored) throw new Error('the pulled row is missing');
    expect(stored).toMatchObject({ sync_seq: 1, added_by_a_later_migration: true });
    const saved = await saveRow(db, 'subjects', { ...stored, name: 'Renamed' }, clock);
    expect(saved).toMatchObject({ name: 'Renamed', sync_seq: 1 });
    expect(saved).not.toHaveProperty('added_by_a_later_migration');
  });

  test('a server time that does not read keeps the pending local change', async () => {
    const { clock, db, server } = setup();
    const input = subjectInput({}, clock);
    await saveRow(db, 'subjects', { ...input, name: 'Here' }, clock);
    server.writeAsServer('subjects', { ...input, name: 'There', client_updated_at: 'not a time' });

    expect(await pullChanges(db, server)).toEqual({ stored: 0, kept: 1 });
    expect((await db.subjects.get(input.id))?.name).toBe('Here');
  });

  test('compares times to the microsecond, as the server writes them', async () => {
    const { clock, db, server } = setup();
    const input = subjectInput({}, clock);
    // The device stamps 03:30:00.000Z; the server's version is 400 microseconds later.
    await saveRow(db, 'subjects', { ...input, name: 'Here' }, clock);
    server.writeAsServer('subjects', {
      ...input,
      name: 'There',
      client_updated_at: '2026-09-15T03:30:00.000400+00:00',
    });

    expect(await pullChanges(db, server)).toEqual({ stored: 1, kept: 0 });
    expect((await db.subjects.get(input.id))?.name).toBe('There');
  });

  test('leaves the cursor where it was when the server cannot be reached', async () => {
    const { clock, db, server } = setup();
    server.writeAsServer('subjects', subjectInput({}, clock));
    await pullChanges(db, server);
    server.failWith = 'SYNC-202';

    await expect(pullChanges(db, server)).rejects.toMatchObject({ code: 'SYNC-202' });
    expect(await readCursor(db)).toBe(1);
  });

  test('a full page that does not move the cursor ends the pull', async () => {
    const { db } = setup();
    const stuck = {
      push: () => Promise.resolve([]),
      pull: () =>
        Promise.resolve({
          rows: Array.from({ length: PULL_PAGE_SIZE }, () => ({ table: 'unknown', row: {} })),
          maxSeq: 0,
        }),
    };
    expect(await pullChanges(db, stuck)).toEqual({ stored: 0, kept: 0 });
    expect(await readCursor(db)).toBe(0);
  });
});
