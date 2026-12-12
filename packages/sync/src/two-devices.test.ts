import { describe, expect, test } from 'vitest';
import { createSyncEngine } from './engine';
import { FakeSyncServer } from './test-support/fake-server';
import { freshDatabase, movableClock, subjectInput, USER } from './test-support/rows';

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
