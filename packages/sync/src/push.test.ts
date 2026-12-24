import { describe, expect, test } from 'vitest';
import { deleteRow, saveRow } from './local-write';
import { outboxCounts } from './outbox';
import { pullChanges, readCursor, writeCursor } from './pull';
import { MAX_ATTEMPTS, pushOutbox } from './push';
import { FakeSyncServer } from './test-support/fake-server';
import { freshDatabase, markInput, movableClock, subjectInput, USER } from './test-support/rows';
import { TransportError } from './transport';

function setup() {
  const clock = movableClock();
  const db = freshDatabase();
  const server = new FakeSyncServer(USER, clock);
  return { clock, db, server };
}

describe('4.4.5 push', () => {
  test('sends the outbox oldest first, then empties it as the server applies it', async () => {
    const { clock, db, server } = setup();
    const first = await saveRow(db, 'subjects', subjectInput({ name: 'First' }, clock), clock);
    clock.advance(1);
    const second = await saveRow(db, 'subjects', subjectInput({ name: 'Second' }, clock), clock);

    expect(await pushOutbox(db, server, clock)).toEqual({ settled: 2, rejected: 0, dead: 0 });
    expect(server.pushCalls[0]?.map((op) => op.row.id)).toEqual([first.id, second.id]);
    const [entry] = server.pushCalls[0] ?? [];
    expect(entry && { ...entry, opId: typeof entry.opId }).toEqual({
      opId: 'string',
      table: 'subjects',
      op: 'upsert',
      row: first,
    });
    expect(await db.outbox.count()).toBe(0);
    expect(server.row('subjects', first.id)?.name).toBe('First');
  });

  test('sends at most 100 entries a call (SEC-S-018), in as many calls as it takes', async () => {
    const { clock, db, server } = setup();
    for (let i = 0; i < 250; i += 1) {
      await saveRow(db, 'subjects', subjectInput({ name: `Subject ${String(i)}` }, clock), clock);
    }
    expect(await pushOutbox(db, server, clock)).toEqual({ settled: 250, rejected: 0, dead: 0 });
    expect(server.pushCalls.map((ops) => ops.length)).toEqual([100, 100, 50]);
  });

  test('removes a stale entry: the server has a newer change', async () => {
    const { clock, db, server } = setup();
    const input = subjectInput({}, clock);
    await saveRow(db, 'subjects', input, clock);
    server.writeAsServer('subjects', {
      ...input,
      name: 'From another device',
      client_updated_at: '2026-09-15T05:00:00.000Z',
    });

    expect(await pushOutbox(db, server, clock)).toEqual({ settled: 1, rejected: 0, dead: 0 });
    expect(await db.outbox.count()).toBe(0);
    expect(server.row('subjects', input.id)?.name).toBe('From another device');
  });

  test('4.4.6 after a stale answer the winner is pulled again, though the cursor was past it', async () => {
    const { clock, db, server } = setup();
    const input = subjectInput({}, clock);
    // Another device's edit, stamped an hour after this device's clock, arrives first.
    server.writeAsServer('subjects', {
      ...input,
      name: 'Laptop',
      client_updated_at: '2026-09-15T04:30:00Z',
    });
    await pullChanges(db, server);
    expect(await readCursor(db)).toBe(1);
    const pulled = await db.subjects.get(input.id);
    if (!pulled) throw new Error('the pulled row is missing');

    // This device edits the row it pulled, but its clock is behind: the server keeps the laptop's.
    await saveRow(db, 'subjects', { ...pulled, name: 'Phone' }, clock);
    expect(await pushOutbox(db, server, clock)).toEqual({ settled: 1, rejected: 0, dead: 0 });
    expect(await readCursor(db)).toBe(0);

    expect(await pullChanges(db, server)).toEqual({ stored: 1, kept: 0 });
    expect((await db.subjects.get(input.id))?.name).toBe('Laptop');
    expect(await readCursor(db)).toBe(1);
  });

  test.each([
    ['', {}],
    [' by release 0.1.1', { unanswered: false, sent: true }],
  ])(
    'an "applied" answer to an entry whose first answer%s was lost is pulled again too',
    async (_by, flags) => {
      const { clock, db, server } = setup();
      const input = subjectInput({}, clock);
      server.writeAsServer('subjects', {
        ...input,
        name: 'Laptop',
        client_updated_at: '2026-09-15T04:30:00Z',
      });
      await pullChanges(db, server);
      const pulled = await db.subjects.get(input.id);
      if (!pulled) throw new Error('the pulled row is missing');
      await saveRow(db, 'subjects', { ...pulled, name: 'Phone' }, clock);

      // The server answers "stale" and records the op, but the answer never arrives.
      const lossy = {
        push: async (ops: Parameters<typeof server.push>[0]) => {
          await server.push(ops);
          throw new TransportError('SYNC-201', 'the answer was lost');
        },
        pull: server.pull.bind(server),
      };
      await expect(pushOutbox(db, lossy, clock)).rejects.toBeInstanceOf(TransportError);
      expect(await db.outbox.toArray()).toEqual([expect.objectContaining({ unanswered: true })]);
      await db.outbox.toCollection().modify(flags);

      // The retry is answered "applied", as sync_push answers every replayed op.
      expect(await pushOutbox(db, server, clock)).toEqual({ settled: 1, rejected: 0, dead: 0 });
      expect(await readCursor(db)).toBe(0);
      await pullChanges(db, server);
      expect((await db.subjects.get(input.id))?.name).toBe('Laptop');
    },
  );

  test('a refusal is a definite answer: the entry is no longer marked as unanswered', async () => {
    const { clock, db, server } = setup();
    await saveRow(db, 'subjects', subjectInput({}, clock), clock);
    // Release 0.1.1 tried it before, without an answer.
    await db.outbox.toCollection().modify({ sent: true });
    server.refuse = () => true;
    await pushOutbox(db, server, clock);
    expect(await db.outbox.toArray()).toEqual([
      expect.objectContaining({ attempts: 1, unanswered: false, sent: false }),
    ]);
  });

  test('a stale answer pulls the row again when only an earlier, refused change of it waits', async () => {
    const { clock, db, server } = setup();
    const input = subjectInput({}, clock);
    await writeCursor(db, 7);
    await saveRow(db, 'subjects', { ...input, name: 'Refused' }, clock);
    clock.advance(1);
    await saveRow(db, 'subjects', { ...input, name: 'Stale' }, clock);
    server.writeAsServer('subjects', { ...input, client_updated_at: '2026-09-15T04:30:00Z' });
    server.refuse = (op) => 'name' in op.row && op.row.name === 'Refused';

    expect(await pushOutbox(db, server, clock)).toEqual({ settled: 1, rejected: 1, dead: 0 });
    expect(await readCursor(db)).toBe(0);
  });

  test('a stale answer for a row this device never pulled sends the next pull back to 0', async () => {
    const { clock, db, server } = setup();
    const input = subjectInput({}, clock);
    await writeCursor(db, 7);
    await saveRow(db, 'subjects', input, clock);
    server.writeAsServer('subjects', { ...input, client_updated_at: '2026-09-15T04:30:00Z' });

    await pushOutbox(db, server, clock);
    expect(await readCursor(db)).toBe(0);
  });

  test('a stale answer leaves the cursor while a later change of the row still waits', async () => {
    const { clock, db, server } = setup();
    const input = subjectInput({}, clock);
    await writeCursor(db, 7);
    await saveRow(db, 'subjects', { ...input, name: 'First' }, clock);
    server.writeAsServer('subjects', { ...input, client_updated_at: '2026-09-15T03:31:00Z' });
    clock.advance(120_000);
    await saveRow(db, 'subjects', { ...input, name: 'Second' }, clock);

    expect(await pushOutbox(db, server, clock)).toEqual({ settled: 2, rejected: 0, dead: 0 });
    expect(server.row('subjects', input.id)?.name).toBe('Second');
    expect(await readCursor(db)).toBe(7);
  });

  test('keeps a rejected entry with its attempt counted and its code, and sends it once per push', async () => {
    const { clock, db, server } = setup();
    server.refuse = () => true;
    await saveRow(db, 'subjects', subjectInput({}, clock), clock);

    expect(await pushOutbox(db, server, clock)).toEqual({ settled: 0, rejected: 1, dead: 0 });
    expect(server.pushCalls).toHaveLength(1);
    expect(await db.outbox.toArray()).toEqual([
      expect.objectContaining({ attempts: 1, code: 'SYNC-203' }),
    ]);
  });

  test(`moves an entry to outbox_dead after ${String(MAX_ATTEMPTS)} refusals (SYNC-204)`, async () => {
    const { clock, db, server } = setup();
    server.refuse = () => true;
    const saved = await saveRow(db, 'subjects', subjectInput({}, clock), clock);

    for (let attempt = 1; attempt < MAX_ATTEMPTS; attempt += 1) {
      await pushOutbox(db, server, clock);
    }
    expect(await db.outbox_dead.count()).toBe(0);
    expect(await pushOutbox(db, server, clock)).toEqual({ settled: 0, rejected: 0, dead: 1 });
    expect(await db.outbox.count()).toBe(0);
    expect(await db.outbox_dead.toArray()).toEqual([
      expect.objectContaining({
        rowId: saved.id,
        attempts: MAX_ATTEMPTS,
        code: 'SYNC-203',
        failedAt: '2026-09-15T03:30:00.000Z',
      }),
    ]);
  });

  test.each([
    ['before the first push', 0],
    [`after ${String(MAX_ATTEMPTS)} refusals`, MAX_ATTEMPTS],
  ])('a mark the server refuses, cleared %s, leaves nothing waiting', async (_label, pushes) => {
    const { clock, db, server } = setup();
    const subject = server.writeAsServer('subjects', subjectInput({}, clock));
    // The day after tomorrow at the college: a phone whose clock runs ahead.
    const mark = await saveRow(
      db,
      'attendance_marks',
      markInput(subject.id, { date: '2026-09-17' }),
      clock,
    );
    for (let push = 0; push < pushes; push += 1) await pushOutbox(db, server, clock);
    expect(await outboxCounts(db)).toEqual(
      pushes === 0 ? { pending: 1, dead: 0 } : { pending: 0, dead: 1 },
    );

    clock.advance(1_000);
    await deleteRow(db, 'attendance_marks', mark.id, clock);
    expect((await pushOutbox(db, server, clock)).settled).toBe(1);
    expect(await outboxCounts(db)).toEqual({ pending: 0, dead: 0 });
    expect(server.row('attendance_marks', mark.id)).toBeUndefined();
  });

  test('so does a refused subject that the student then unticks in onboarding', async () => {
    const { clock, db, server } = setup();
    server.refuse = ({ op }) => op === 'upsert';
    const subject = await saveRow(db, 'subjects', subjectInput({}, clock), clock);
    await pushOutbox(db, server, clock);
    clock.advance(1_000);
    await deleteRow(db, 'subjects', subject.id, clock);
    expect(await pushOutbox(db, server, clock)).toEqual({ settled: 1, rejected: 1, dead: 0 });
    expect(await outboxCounts(db)).toEqual({ pending: 0, dead: 0 });
  });

  test('only what a settled change replaced is dropped: not a later one, not another row', async () => {
    const { clock, db, server } = setup();
    const input = subjectInput({}, clock);
    const other = subjectInput({ name: 'Refused' }, clock);
    server.refuse = (op) => 'name' in op.row && op.row.name === 'Refused';
    for (const row of [
      { ...input, name: 'Refused' },
      other,
      input,
      { ...input, name: 'Refused' },
    ]) {
      await saveRow(db, 'subjects', row, clock);
      clock.advance(1);
    }

    expect(await pushOutbox(db, server, clock)).toEqual({ settled: 1, rejected: 3, dead: 0 });
    const left = await db.outbox.orderBy('seq').toArray();
    expect(left.map((entry) => entry.rowId)).toEqual([other.id, input.id]);
    expect(left[1]?.row).toMatchObject({ client_updated_at: '2026-09-15T03:30:00.003Z' });
  });

  test('ATT-301 a refusal keeps the code of its rule', async () => {
    const { clock, db, server } = setup();
    const subject = server.writeAsServer('subjects', subjectInput({}, clock));
    for (const date of ['2026-09-16', '2026-09-17']) {
      await saveRow(db, 'attendance_marks', markInput(subject.id, { date }), clock);
    }
    expect(await pushOutbox(db, server, clock)).toEqual({ settled: 1, rejected: 1, dead: 0 });
    expect(await db.outbox.toArray()).toEqual([
      expect.objectContaining({ code: 'ATT-301', attempts: 1 }),
    ]);
  });

  test('a code the server leaves out is recorded as SYNC-203', async () => {
    const { clock, db } = setup();
    await saveRow(db, 'subjects', subjectInput({}, clock), clock);
    const silent = {
      push: (ops: { opId: string }[]) =>
        Promise.resolve(ops.map(({ opId }) => ({ opId, status: 'rejected' as const }))),
      pull: () => Promise.resolve({ rows: [], maxSeq: 0 }),
    };
    await pushOutbox(db, silent, clock);
    expect((await db.outbox.toArray())[0]?.code).toBe('SYNC-203');
  });

  test('is idempotent: a push the server already applied settles again without a change', async () => {
    const { clock, db, server } = setup();
    const saved = await saveRow(db, 'subjects', subjectInput({}, clock), clock);
    const [entry] = await db.outbox.toArray();
    await pushOutbox(db, server, clock);
    // The answer was lost: the device sends the same op again.
    if (entry) await db.outbox.add(entry);
    const seq = server.row('subjects', saved.id)?.sync_seq;

    expect(await pushOutbox(db, server, clock)).toEqual({ settled: 1, rejected: 0, dead: 0 });
    expect(server.row('subjects', saved.id)?.sync_seq).toBe(seq);
  });

  test('leaves the outbox as it was when the server cannot be reached', async () => {
    const { clock, db, server } = setup();
    server.failWith = 'SYNC-201';
    await saveRow(db, 'subjects', subjectInput({}, clock), clock);

    await expect(pushOutbox(db, server, clock)).rejects.toBeInstanceOf(TransportError);
    expect(await db.outbox.toArray()).toEqual([expect.objectContaining({ attempts: 0 })]);
  });

  test('an entry the server does not answer stays for the next push', async () => {
    const { clock, db } = setup();
    await saveRow(db, 'subjects', subjectInput({}, clock), clock);
    const forgetful = {
      push: () => Promise.resolve([]),
      pull: () => Promise.resolve({ rows: [], maxSeq: 0 }),
    };
    expect(await pushOutbox(db, forgetful, clock)).toEqual({ settled: 0, rejected: 0, dead: 0 });
    expect(await db.outbox.toArray()).toEqual([expect.objectContaining({ attempts: 0 })]);
  });

  test('an empty outbox sends nothing', async () => {
    const { clock, db, server } = setup();
    expect(await pushOutbox(db, server, clock)).toEqual({ settled: 0, rejected: 0, dead: 0 });
    expect(server.pushCalls).toHaveLength(0);
  });
});
