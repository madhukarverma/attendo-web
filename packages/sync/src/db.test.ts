import { newId } from '@attendo/core';
import { Dexie } from 'dexie';
import { describe, expect, test, vi } from 'vitest';
import { databaseName, openSyncDatabase, SyncDatabase } from './db';
import { saveRow } from './local-write';
import { retryDeadEntries } from './outbox';
import { hasPulled, pullChanges, readCursor } from './pull';
import { pushOutbox } from './push';
import { isSyncTable, SYNC_TABLES } from './tables';
import { FakeSyncServer } from './test-support/fake-server';
import { openRelease011, syncRelease011 } from './test-support/old-releases';
import { freshDatabase, markInput, movableClock, subjectInput, USER } from './test-support/rows';

describe('4.4.1 the device database', () => {
  test('one database per user, named by the lowercased user ID (4.4.9 clears exactly it)', () => {
    expect(databaseName('0190D6A2-0000-7000-8000-0000000000A1')).toBe(
      'attendo-sync-0190d6a2-0000-7000-8000-0000000000a1',
    );
    const db = openSyncDatabase('0190d6a2-0000-7000-8000-0000000000b1');
    expect(db.name).toBe('attendo-sync-0190d6a2-0000-7000-8000-0000000000b1');
    expect(db.tables.map((table) => table.name).sort()).toEqual([
      'attendance_marks',
      'meta',
      'outbox',
      'outbox_dead',
      'personal_events',
      'shared',
      'subjects',
      'timetable_slots',
      'user_preferences',
    ]);
  });

  test('the synced tables this version knows', () => {
    expect(SYNC_TABLES).toEqual([
      'subjects',
      'attendance_marks',
      'timetable_slots',
      'personal_events',
      'user_preferences',
    ]);
    expect(isSyncTable('timetable_slots')).toBe(true);
    expect(isSyncTable('assessments')).toBe(false);
  });

  test('SYNC-204 Retry puts dead entries back in the outbox, in their order, with a fresh count', async () => {
    const clock = movableClock();
    const db = openSyncDatabase('0190d6a2-0000-7000-8000-0000000000c1');
    await saveRow(db, 'subjects', subjectInput({}, clock), clock);
    await saveRow(db, 'subjects', subjectInput({}, clock), clock);
    const entries = await db.outbox.orderBy('seq').toArray();
    await db.outbox.clear();
    for (const entry of entries) {
      if (entry.seq === undefined) continue;
      await db.outbox_dead.add({
        ...entry,
        seq: entry.seq,
        attempts: 5,
        code: 'SYNC-203',
        failedAt: clock.now().toISOString(),
      });
    }

    expect(await retryDeadEntries(db)).toBe(2);
    expect(await db.outbox_dead.count()).toBe(0);
    const back = await db.outbox.orderBy('seq').toArray();
    expect(back.map((entry) => entry.opId)).toEqual(entries.map((entry) => entry.opId));
    expect(back.every((entry) => entry.attempts === 0 && entry.code === undefined)).toBe(true);
    db.close();
    await Dexie.delete(db.name);
  });
});

describe('4.4.9 the database while another tab changes it', () => {
  test('deleted at sign-out, it closes here for good: no read or write makes it again', async () => {
    const clock = movableClock();
    const db = freshDatabase();
    await saveRow(db, 'subjects', subjectInput({}, clock), clock);
    await Dexie.delete(db.name);
    await expect(db.subjects.count()).rejects.toThrow('closed');
    await expect(saveRow(db, 'subjects', subjectInput({}, clock), clock)).rejects.toThrow('closed');
    expect(await Dexie.exists(db.name)).toBe(false);
  });

  test('upgraded by a newer release, it opens again at its next use (15.7)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const clock = movableClock();
    const db = freshDatabase();
    await saveRow(db, 'subjects', subjectInput({}, clock), clock);
    const next = new Dexie(db.name);
    next.version(5).stores({ ...Object.fromEntries(openTables(db)), assessments: 'id' });
    await next.open();
    expect(await db.subjects.count()).toBe(1);
    next.close();
    db.close();
    await Dexie.delete(db.name);
    warn.mockRestore();
  });
});

/** Each table of a database with its keys and indexes, as Dexie's `stores()` takes them. */
function openTables(db: Dexie): [string, string][] {
  return db.tables.map(({ name, schema: { primKey, indexes } }) => [
    name,
    [primKey, ...indexes].map(({ src }) => src).join(', '),
  ]);
}

describe('4.4.6 a device that ran release 0.1.1', () => {
  // A phone that 0.1.1 filled, with one change waiting and one given up, and a laptop's marks.
  async function phoneWithRelease011() {
    const clock = movableClock();
    const server = new FakeSyncServer(USER, clock);
    const name = `upgrade-${newId()}`;
    const old = openRelease011(name);
    const subject = server.writeAsServer('subjects', subjectInput({ name: 'Maths' }, clock));
    server.writeAsServer('attendance_marks', markInput(subject.id));
    await syncRelease011(old, server);
    const row = {
      ...subjectInput({ name: 'Waiting' }, clock),
      client_updated_at: clock.now().toISOString(),
    };
    const entry = {
      table: 'subjects',
      rowId: row.id,
      op: 'upsert',
      row,
      createdAt: row.client_updated_at,
    };
    await old.table('subjects').put(row);
    await old.table('outbox').add({ ...entry, opId: newId(clock), attempts: 0 });
    await old.table('outbox_dead').add({
      ...entry,
      opId: newId(clock),
      seq: 99,
      rowId: subject.id,
      attempts: 5,
      code: 'SYNC-203',
      failedAt: row.client_updated_at,
    });
    return { clock, server, name, old, subject, waiting: row };
  }

  test('keeps its subjects and unsent changes, and pulls again from 0 for the marks', async () => {
    const { clock, server, name, old, subject, waiting } = await phoneWithRelease011();
    expect(await old.table('meta').get('cursor')).toEqual({ key: 'cursor', value: 2 });
    old.close();

    const db = new SyncDatabase(name);
    expect((await db.subjects.toArray()).map((row) => row.name).sort()).toEqual([
      'Maths',
      'Waiting',
    ]);
    expect(await db.outbox.toArray()).toEqual([expect.objectContaining({ rowId: waiting.id })]);
    expect(await db.outbox_dead.count()).toBe(1);
    expect(await readCursor(db)).toBe(0);
    expect(await hasPulled(db)).toBe(false);

    await pushOutbox(db, server, clock);
    await pullChanges(db, server);
    expect(server.row('subjects', waiting.id)?.name).toBe('Waiting');
    expect(await db.attendance_marks.toArray()).toEqual([
      expect.objectContaining({ subject_id: subject.id, date: '2026-09-15' }),
    ]);
    db.close();
    await Dexie.delete(name);
  });

  test('a tab still on 0.1.1, or a rollback to it, works on, and this version misses no mark', async () => {
    const { clock, server, name, old, subject } = await phoneWithRelease011();
    // Opening this version upgrades the database under the old tab.
    const db = new SyncDatabase(name);
    await pullChanges(db, server);
    expect(await db.attendance_marks.count()).toBe(1);

    // The laptop marks two more days; the old tab, still in charge, pushes this version's mark
    // and pulls past the laptop's without keeping them.
    clock.advance(60_000);
    server.writeAsServer('attendance_marks', markInput(subject.id, { date: '2026-09-14' }));
    server.writeAsServer('attendance_marks', markInput(subject.id, { date: '2026-09-11' }));
    server.writeAsServer('subjects', { ...subject, name: 'Maths II' });
    const mine = await saveRow(
      db,
      'attendance_marks',
      markInput(subject.id, { date: '2026-09-10', status: 'absent' }),
      clock,
    );
    await syncRelease011(old, server);
    expect((await old.table('subjects').get(subject.id)) as unknown).toMatchObject({
      name: 'Maths II',
    });
    expect(await db.outbox.count()).toBe(0);
    expect(server.row('attendance_marks', mine.id)?.status).toBe('absent');
    expect(await db.attendance_marks.count()).toBe(2);

    // Back in this version: every mark arrives, whatever the old tab's cursor says.
    await pullChanges(db, server);
    expect((await db.attendance_marks.toArray()).map((mark) => mark.date).sort()).toEqual([
      '2026-09-10',
      '2026-09-11',
      '2026-09-14',
      '2026-09-15',
    ]);
    old.close();
    db.close();
    await Dexie.delete(name);
  });

  test('15.7 after a rollback, 0.1.1 sends the marks this version made offline, and syncs on', async () => {
    const { clock, server, name, old, subject } = await phoneWithRelease011();
    const db = new SyncDatabase(name);
    const mark = await saveRow(db, 'attendance_marks', markInput(subject.id), clock);
    server.failWith = 'SYNC-201';
    await expect(pushOutbox(db, server, clock)).rejects.toMatchObject({ code: 'SYNC-201' });
    db.close();

    server.failWith = null;
    server.writeAsServer('subjects', { ...subject, name: 'Maths II' });
    await syncRelease011(old, server);
    expect(await old.table('outbox').count()).toBe(0);
    expect(server.row('attendance_marks', mark.id)?.status).toBe('present');
    expect((await old.table('subjects').get(subject.id)) as unknown).toMatchObject({
      name: 'Maths II',
    });
    old.close();
    await Dexie.delete(name);
  });

  test.each([
    ['a newer mark of the day on another device', 'laptop'],
    ['a first try of its own that got no answer', 'offline'],
  ])(
    '0.1.1 stops at a mark after %s; this version goes on, and nothing is lost',
    async (_label, why) => {
      const { clock, server, name, old, subject } = await phoneWithRelease011();
      const db = new SyncDatabase(name);
      const mark = await saveRow(db, 'attendance_marks', markInput(subject.id), clock);
      clock.advance(1_000);
      if (why === 'laptop') {
        server.writeAsServer('attendance_marks', markInput(subject.id, { status: 'absent' }));
      } else {
        server.failWith = 'SYNC-201';
        await expect(syncRelease011(old, server)).rejects.toMatchObject({ code: 'SYNC-201' });
        server.failWith = null;
      }
      // It doesn't know the table: the change stays in its outbox each time (Stage 2 TG4, STATUS.md).
      for (let run = 0; run < 2; run += 1) {
        await expect(syncRelease011(old, server)).rejects.toThrow('attendance_marks');
        expect(await db.outbox.toArray()).toContainEqual(
          expect.objectContaining({ rowId: mark.id }),
        );
      }

      await pushOutbox(db, server, clock);
      await pullChanges(db, server);
      expect(await db.outbox.count()).toBe(0);
      const status = why === 'laptop' ? 'absent' : 'present';
      expect(server.row('attendance_marks', mark.id)?.status).toBe(status);
      expect((await db.attendance_marks.get(mark.id))?.status).toBe(status);
      await syncRelease011(old, server);
      old.close();
      db.close();
      await Dexie.delete(name);
    },
  );
});

describe('15.7 a rollback from a newer release to this one', () => {
  test('sends the changes of a table it does not know, and has that release pull again', async () => {
    const clock = movableClock();
    const server = new FakeSyncServer(USER, clock);
    const name = `rollback-${newId()}`;
    const next = new Dexie(name);
    next.version(5).stores({
      ...Object.fromEntries(openTables(new SyncDatabase(name))),
      assessments: 'id',
    });
    await next.table('meta').bulkPut([
      { key: 'cursor:3', value: 5 },
      { key: 'cursor:4', value: 9 },
      { key: 'pulled:4', value: 1 },
    ]);
    const row = { id: newId(clock), user_id: USER, client_updated_at: clock.now().toISOString() };
    const entry = { table: 'assessments', rowId: row.id, op: 'upsert', row, attempts: 0 };
    await next.table('outbox').add({ ...entry, opId: newId(clock) });
    await next.table('outbox').add({ ...entry, opId: newId(clock), unanswered: true });
    next.close();

    const db = new SyncDatabase(name);
    const sent: string[] = [];
    const newerServer = {
      push(ops: { opId: string; table: string }[]) {
        sent.push(...ops.map(({ table }) => table));
        return Promise.resolve(ops.map(({ opId }) => ({ opId, status: 'applied' as const })));
      },
      pull: server.pull.bind(server),
    };
    expect(await pushOutbox(db, newerServer, clock)).toEqual({ settled: 2, rejected: 0, dead: 0 });
    expect(sent).toEqual(['assessments', 'assessments']);
    expect(await db.outbox.count()).toBe(0);
    // The newer release's cursor starts again; this one's stays, and so does the first pull.
    expect(await db.meta.toCollection().primaryKeys()).toEqual(['cursor:3', 'pulled:4']);
    expect(await readCursor(db)).toBe(5);
    db.close();
    await Dexie.delete(name);
  });
});
