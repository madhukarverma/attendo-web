import { describe, expect, test } from 'vitest';
import { createSyncEngine } from './engine';
import { pullChanges } from './pull';
import { FakeSyncServer } from './test-support/fake-server';
import { freshDatabase, markInput, movableClock, subjectInput, USER } from './test-support/rows';

// Two devices of one student against one server, with the real engine, Dexie and outbox.
function device(server: FakeSyncServer, clock: ReturnType<typeof movableClock>) {
  const db = freshDatabase();
  const environment = { isOnline: () => true, isVisible: () => true, on: () => () => undefined };
  return { db, engine: createSyncEngine({ db, transport: server, clock, environment }) };
}

describe('4.4 offline-first sync across two devices', () => {
  test('a change on one device reaches the other, and the later of two edits wins on both', async () => {
    const clock = movableClock();
    const server = new FakeSyncServer(USER, clock);
    const phone = device(server, clock);
    const laptop = device(server, clock);

    const subject = await phone.engine.save('subjects', subjectInput({ name: 'Maths' }, clock));
    await phone.engine.sync();
    await laptop.engine.sync();
    expect((await laptop.db.subjects.get(subject.id))?.name).toBe('Maths');

    // The phone edits offline first; the laptop edits a minute later and syncs.
    server.failWith = 'SYNC-201';
    clock.advance(1_000);
    await phone.engine.save('subjects', { ...subject, name: 'Maths (phone)' });
    await phone.engine.sync();
    server.failWith = null;
    clock.advance(60_000);
    await laptop.engine.save('subjects', { ...subject, name: 'Maths (laptop)' });
    await laptop.engine.sync();

    // Back online, the phone's older edit is stale and the laptop's version arrives.
    await phone.engine.sync();
    expect((await phone.db.subjects.get(subject.id))?.name).toBe('Maths (laptop)');
    expect((await phone.engine.snapshot()).pending).toBe(0);
    expect(server.row('subjects', subject.id)?.name).toBe('Maths (laptop)');

    // A delete on one device reaches the other as a soft delete.
    clock.advance(1_000);
    await phone.engine.remove('subjects', subject.id);
    await phone.engine.sync();
    await laptop.engine.sync();
    expect((await laptop.db.subjects.get(subject.id))?.deleted_at).not.toBeNull();
  });

  test('an edit stamped before a version the device already pulled gives way to that version', async () => {
    // The phone's clock runs two minutes behind the laptop's.
    const laptopClock = movableClock();
    laptopClock.advance(120_000);
    const phoneClock = movableClock();
    const server = new FakeSyncServer(USER, laptopClock);
    const laptop = device(server, laptopClock);
    const phone = device(server, phoneClock);

    const subject = await laptop.engine.save(
      'subjects',
      subjectInput({ name: 'Maths' }, laptopClock),
    );
    await laptop.engine.sync();
    await phone.engine.sync();
    const pulled = await phone.db.subjects.get(subject.id);
    if (!pulled) throw new Error('the phone did not get the subject');

    phoneClock.advance(1_000);
    await phone.engine.save('subjects', { ...pulled, name: 'Maths (phone)' });
    await phone.engine.sync();

    expect(server.row('subjects', subject.id)?.name).toBe('Maths');
    expect((await phone.db.subjects.get(subject.id))?.name).toBe('Maths');
    expect(await phone.engine.snapshot()).toMatchObject({ pending: 0, chip: { state: 'saved' } });
  });
});

describe('4.4.3 marks on two devices', () => {
  // Two devices that both have the subject, and what each of them holds afterwards.
  async function pair() {
    const clock = movableClock();
    const server = new FakeSyncServer(USER, clock);
    const phone = device(server, clock);
    const laptop = device(server, clock);
    const subject = await phone.engine.save('subjects', subjectInput({}, clock));
    await phone.engine.sync();
    await laptop.engine.sync();
    const held = async ({ db }: typeof phone) =>
      (await db.attendance_marks.orderBy('date').toArray()).map(
        ({ date, status, sessions, deleted_at }) => ({
          date,
          mark: deleted_at === null ? `${status} ${String(sessions)}` : 'cleared',
        }),
      );
    return { clock, server, phone, laptop, subject, held };
  }

  test.each([
    ['the phone', ['phone', 'laptop', 'phone']],
    ['the laptop', ['laptop', 'phone', 'laptop']],
  ] as const)('marked offline, they end up equal when %s syncs first', async (_label, order) => {
    const { clock, server, subject, held, ...devices } = await pair();
    const { phone, laptop } = devices;
    // Both mark Monday, one after the other; each also marks a day of its own.
    await phone.engine.save('attendance_marks', markInput(subject.id, { date: '2026-09-14' }));
    await phone.engine.save('attendance_marks', markInput(subject.id, { date: '2026-09-11' }));
    clock.advance(60_000);
    await laptop.engine.save(
      'attendance_marks',
      markInput(subject.id, { date: '2026-09-14', status: 'absent', sessions: 2 }),
    );
    await laptop.engine.save('attendance_marks', markInput(subject.id, { date: '2026-09-10' }));

    for (const name of order) await devices[name].engine.sync();
    const both = [
      { date: '2026-09-10', mark: 'present 1' },
      { date: '2026-09-11', mark: 'present 1' },
      { date: '2026-09-14', mark: 'absent 2' },
    ];
    expect(await held(phone)).toEqual(both);
    expect(await held(laptop)).toEqual(both);
    expect(server.tables.get('attendance_marks')?.size).toBe(3);
  });

  test('a day cleared and marked again is one row on both, and a newer mark survives a pull', async () => {
    const { clock, server, phone, laptop, subject, held } = await pair();
    const mark = await phone.engine.save('attendance_marks', markInput(subject.id));
    clock.advance(1_000);
    await phone.engine.remove('attendance_marks', mark.id);
    await phone.engine.sync();
    await laptop.engine.sync();
    expect(await held(laptop)).toEqual([{ date: '2026-09-15', mark: 'cleared' }]);

    // The laptop marks the day again; the phone, still offline, marks it after that.
    clock.advance(1_000);
    await laptop.engine.save('attendance_marks', markInput(subject.id, { status: 'cancelled' }));
    await laptop.engine.sync();
    clock.advance(1_000);
    await phone.engine.save('attendance_marks', markInput(subject.id, { status: 'absent' }));
    await pullChanges(phone.db, server);
    expect(await held(phone)).toEqual([{ date: '2026-09-15', mark: 'absent 1' }]);

    await phone.engine.sync();
    await laptop.engine.sync();
    expect(await held(laptop)).toEqual([{ date: '2026-09-15', mark: 'absent 1' }]);
    expect(server.tables.get('attendance_marks')?.size).toBe(1);
  });
});
