import { addDays, localDate, newId, systemClock } from '@attendo/core';
import type { SyncRow, SyncTable } from '@attendo/sync';
import { openRelease020, syncRelease020 } from '@attendo/sync/old-releases';
import { expect, test, vi } from 'vitest';
import {
  answerLost,
  event,
  mark,
  offline,
  openDevice,
  slot,
  subject,
  syncAll,
  type Device,
} from './device';
import { onboardedStudent } from './student';

// 4.4 with nothing faked but the connection: several devices of one student, each with its own
// device database, outbox and session, against the real sync_push, sync_pull and row level
// security.

/** What a device shows for a day: "present 1", or null for no mark. */
async function shown({ db, userId }: Device, subjectId: string, date: string) {
  const row = await db.attendance_marks.get(mark({ userId }, subjectId, date).id);
  return row === undefined || row.deleted_at !== null
    ? null
    : `${row.status} ${String(row.sessions)}`;
}

/** Every live mark of a device, as text, in an order that doesn't depend on how it came. */
async function allMarks({ db }: Device): Promise<string[]> {
  const rows = await db.attendance_marks.toArray();
  return rows
    .filter((row) => row.deleted_at === null)
    .map((row) => `${row.subject_id} ${row.date} ${row.status}`)
    .sort();
}

const FIRST_DAY = '2026-01-01';

test('4.4.5 4.4.6 four devices that sync at the same moment miss none of each other’s marks', async () => {
  const student = await onboardedStudent('DSA', 'Maths', 'OS');
  const devices = await Promise.all(student.subjects.map(() => openDevice(student)));
  const reader = student.device;
  const DAYS = 200;

  // A subject for each device, and more marks than one pull takes (500) or one push (100).
  await Promise.all(
    devices.map(async ({ userId, engine, db }, index) => {
      await engine.sync();
      const own = student.subjects[index];
      if (own === undefined) throw new Error('a subject for each device');
      await db.transaction('rw', db.attendance_marks, db.outbox, async () => {
        for (let n = 0; n < DAYS; n += 1) {
          await engine.save('attendance_marks', mark({ userId }, own.id, addDays(FIRST_DAY, n)));
        }
      });
    }),
  );

  // All at once, while the fourth reads again and again.
  const writing = new AbortController();
  const reading = (async () => {
    while (!writing.signal.aborted) await reader.engine.sync();
  })();
  try {
    await Promise.all(devices.map(syncAll));
  } finally {
    writing.abort();
    await reading;
  }

  await Promise.all([reader, ...devices].map(syncAll));
  const marks = await allMarks(reader);
  expect(marks).toHaveLength(DAYS * devices.length);
  for (const device of devices) expect(await allMarks(device)).toEqual(marks);
  // A new device gets them all in one go.
  const fresh = await openDevice(student);
  await fresh.engine.sync();
  expect(await allMarks(fresh)).toEqual(marks);
});

const today = localDate(systemClock.now(), 'Asia/Kolkata');
const yesterday = addDays(today, -1);

test('4.4.5 a push whose answer was lost goes again, and a newer change made meanwhile stays', async () => {
  const { device: phone, subjects, ...student } = await onboardedStudent('DSA', 'Maths');
  const [dsa, maths] = subjects.map(({ id }) => id);
  if (dsa === undefined || maths === undefined) throw new Error('two subjects');
  const laptop = await openDevice(student);

  await phone.engine.save('attendance_marks', mark(phone, dsa, today));
  await phone.engine.save('attendance_marks', mark(phone, maths, today));
  phone.network(answerLost);
  await phone.engine.sync();
  expect(await phone.engine.snapshot()).toMatchObject({ pending: 2, lastError: 'SYNC-201' });

  // The server has both all the same, and the student changes one of them on the laptop.
  await laptop.engine.sync();
  expect(await shown(laptop, maths, today)).toBe('present 1');
  await laptop.engine.save('attendance_marks', mark(laptop, dsa, today, { status: 'absent' }));
  await laptop.engine.sync();

  phone.network();
  await phone.engine.sync();
  expect(await phone.engine.snapshot()).toMatchObject({ pending: 0, dead: 0, lastError: null });
  for (const device of [phone, laptop]) {
    expect(await shown(device, dsa, today)).toBe('absent 1');
    expect(await shown(device, maths, today)).toBe('present 1');
  }
});

test('4.4.5 a device whose clock is an hour ahead doesn’t win every later change', async () => {
  const student = await onboardedStudent('DSA');
  const ahead = await openDevice(student, {
    now: () => new Date(systemClock.now().getTime() + 60 * 60 * 1000),
  });
  const right = student.device;
  const dsa = student.subjects[0]?.id ?? '';
  await ahead.engine.sync();

  await ahead.engine.save('attendance_marks', mark(ahead, dsa, today));
  await ahead.engine.sync();
  await right.engine.sync();
  expect(await shown(right, dsa, today)).toBe('present 1');

  await right.engine.save('attendance_marks', mark(right, dsa, today, { status: 'absent' }));
  await right.engine.sync();
  await ahead.engine.sync();
  expect(await shown(right, dsa, today)).toBe('absent 1');
  expect(await shown(ahead, dsa, today)).toBe('absent 1');
});

test('4.4.4 4.4.5 a day of changes without a connection arrives in the order it was made', async () => {
  const { device: phone, subjects, ...student } = await onboardedStudent('DSA');
  const dsa = subjects[0];
  if (dsa === undefined) throw new Error('a subject');
  const laptop = await openDevice(student);
  await laptop.engine.sync();

  phone.network(offline);
  // A subject and its marks, made here and unknown to the server: the subject must go up first.
  const lab = await phone.engine.save('subjects', subject(phone, 'Networks Lab'));
  for (let n = 0; n < 120; n += 1) {
    await phone.engine.save('attendance_marks', mark(phone, lab.id, addDays(today, -n)));
  }
  await phone.engine.save('attendance_marks', mark(phone, dsa.id, today));
  await phone.engine.remove('attendance_marks', mark(phone, dsa.id, today).id);
  await phone.engine.save('attendance_marks', mark(phone, dsa.id, yesterday, { sessions: 2 }));
  await phone.engine.save('subjects', { ...dsa, archived_at: systemClock.now().toISOString() });
  await phone.engine.sync();
  expect(await phone.engine.snapshot()).toMatchObject({
    pending: 125,
    lastError: 'SYNC-201',
    chip: { state: 'offline' },
  });

  // Meanwhile the laptop marks the subject that the phone archives.
  await laptop.engine.save('attendance_marks', mark(laptop, dsa.id, today, { status: 'absent' }));
  await laptop.engine.sync();

  phone.network();
  await phone.engine.sync();
  await laptop.engine.sync();
  expect(await phone.engine.snapshot()).toMatchObject({ pending: 0, dead: 0 });
  for (const device of [phone, laptop]) {
    expect(await device.db.attendance_marks.where('subject_id').equals(lab.id).count()).toBe(120);
    expect(await shown(device, dsa.id, today)).toBe('absent 1');
    expect(await shown(device, dsa.id, yesterday)).toBe('present 2');
    expect((await device.db.subjects.get(dsa.id))?.archived_at).not.toBeNull();
  }
});

/** The student's classes and events on a device, as text. */
async function planOf({ db }: Device): Promise<string[]> {
  const [slots, events] = await Promise.all([
    db.timetable_slots.toArray(),
    db.personal_events.toArray(),
  ]);
  return [
    ...slots
      .filter((row) => row.deleted_at === null)
      .map((row) => [row.weekday, row.starts_at, row.ends_at, row.room ?? '-'].join(' ')),
    ...events
      .filter((row) => row.deleted_at === null)
      .map((row) => [row.kind, row.title, row.starts_on, row.ends_on].join(' ')),
  ].sort();
}

test('TT-F-001 CAL-F-002 4.4.5 classes and events made offline reach the other device, the later edit wins, and a delete arrives', async () => {
  const { device: phone, subjects, ...student } = await onboardedStudent('DSA');
  const dsa = subjects[0]?.id ?? '';
  const laptop = await openDevice(student);

  phone.network(offline);
  const monday = await phone.engine.save('timetable_slots', slot(phone, dsa, { room: 'B201' }));
  const lab = await phone.engine.save('timetable_slots', slot(phone, dsa, { weekday: 6 }));
  const quiz = await phone.engine.save('personal_events', event(phone));
  await phone.engine.sync();
  phone.network();
  await syncAll(phone);
  await syncAll(laptop);
  expect(await planOf(laptop)).toEqual([
    '1 09:00 10:00 B201',
    '6 09:00 10:00 -',
    'exam Quiz 2026-11-02 2026-11-02',
  ]);

  // The phone edits both without a connection; the laptop does so later, and is there first.
  phone.network(offline);
  await phone.engine.save('timetable_slots', { ...monday, starts_at: '08:00' });
  await phone.engine.save('personal_events', { ...quiz, title: 'Quiz (phone)' });
  await laptop.engine.save('timetable_slots', { ...monday, weekday: 2 });
  await laptop.engine.save('personal_events', { ...quiz, ends_on: '2026-11-03' });
  await laptop.engine.remove('timetable_slots', lab.id);
  await syncAll(laptop);
  phone.network();
  await syncAll(phone);
  for (const device of [phone, laptop]) {
    expect(await planOf(device)).toEqual(['2 09:00 10:00 B201', 'exam Quiz 2026-11-02 2026-11-03']);
  }

  await phone.engine.remove('personal_events', quiz.id);
  await syncAll(phone);
  await syncAll(laptop);
  expect(await planOf(laptop)).toEqual(['2 09:00 10:00 B201']);
});

/** A row that waits to be sent, put there past this version's own checks: another release's. */
async function saveUnchecked(
  db: Pick<Device['db'], 'table'>,
  table: SyncTable,
  input: object,
): Promise<void> {
  const now = systemClock.now().toISOString();
  const row = { ...input, client_updated_at: now } as SyncRow;
  await db.table(table).put(row);
  const entry = { opId: newId(), table, rowId: row.id, row, createdAt: now, attempts: 0 };
  await db.table('outbox').add({ ...entry, op: 'upsert' });
}

test('TT-401 CAL-411 SEC-S-023 what the server refuses comes back with its code, and is gone once corrected', async () => {
  const [{ device: phone, subjects, ...student }, neighbour] = await Promise.all([
    onboardedStudent('DSA'),
    onboardedStudent('OS'),
  ]);
  const dsa = subjects[0]?.id ?? '';
  const backwards = slot(phone, dsa, { starts_at: '10:00', ends_at: '09:00' });
  const theirs = slot(phone, neighbour.subjects[0]?.id ?? '');
  const reversed = event(phone, { ends_on: '2026-11-01' });
  // This version's own check stops them first.
  await expect(phone.engine.save('timetable_slots', backwards)).rejects.toThrow('TT-401');
  await expect(phone.engine.save('personal_events', reversed)).rejects.toThrow('CAL-411');

  await saveUnchecked(phone.db, 'timetable_slots', backwards);
  await saveUnchecked(phone.db, 'timetable_slots', theirs);
  await saveUnchecked(phone.db, 'personal_events', reversed);
  // They don't hold up what comes after them.
  await phone.engine.save('timetable_slots', slot(phone, dsa, { weekday: 3 }));
  await phone.engine.sync();
  expect((await phone.db.outbox.toArray()).map(({ rowId, code }) => [rowId, code])).toEqual([
    [backwards.id, 'TT-401'],
    [theirs.id, 'SYNC-203'],
    [reversed.id, 'CAL-411'],
  ]);

  await phone.engine.save('timetable_slots', { ...backwards, ends_at: '11:00' });
  await phone.engine.save('timetable_slots', { ...theirs, subject_id: dsa });
  await phone.engine.save('personal_events', { ...reversed, ends_on: '2026-11-02' });
  // The refused ones go once more, before the corrected ones that end them.
  await syncAll(phone);
  const laptop = await openDevice(student);
  await syncAll(laptop);
  expect(await planOf(laptop)).toEqual([
    '1 09:00 10:00 -',
    '1 10:00 11:00 -',
    '3 09:00 10:00 -',
    'exam Quiz 2026-11-02 2026-11-02',
  ]);
});

test('4.4.6 15.7 a tab still on 0.2.0 beside this version loses nothing and sends nothing twice, and every class and event arrives', async () => {
  const { device: laptop, subjects, ...student } = await onboardedStudent('DSA');
  const dsa = subjects[0]?.id ?? '';
  const monday = await laptop.engine.save('timetable_slots', slot(laptop, dsa));
  const quiz = await laptop.engine.save('personal_events', event(laptop));
  await syncAll(laptop);

  // 0.2.0 has filled the phone, and passed the class and the event by; a mark still waits there.
  const phone = await openDevice(student);
  const push = vi.spyOn(phone.transport, 'push');
  const old = openRelease020(phone.db.name);
  await syncRelease020(old, phone.transport);
  await saveUnchecked(old, 'attendance_marks', mark(phone, dsa, today));

  // A tab of this version updates the database, and the old one stays open and in charge. Dexie
  // says so to the console.
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  expect(await planOf(phone)).toEqual([]);
  warn.mockRestore();
  await phone.engine.save('timetable_slots', slot(phone, dsa, { weekday: 2 }));
  await phone.engine.save('personal_events', event(phone, { title: 'Viva' }));
  await syncRelease020(old, phone.transport);
  expect(await phone.db.outbox.count()).toBe(0);
  await syncAll(phone);
  expect(await planOf(phone)).toEqual([
    '1 09:00 10:00 -',
    '2 09:00 10:00 -',
    'exam Quiz 2026-11-02 2026-11-02',
    'exam Viva 2026-11-02 2026-11-02',
  ]);

  // Both devices change the class and the event, the laptop later. The old tab sends the phone's
  // changes, and pulls past the laptop's.
  await phone.engine.save('timetable_slots', { ...monday, room: 'B201' });
  await phone.engine.save('personal_events', { ...quiz, title: 'Quiz (phone)' });
  await laptop.engine.save('timetable_slots', { ...monday, weekday: 5 });
  await laptop.engine.save('personal_events', { ...quiz, title: 'Quiz 2' });
  await laptop.engine.save('timetable_slots', slot(laptop, dsa, { weekday: 3 }));
  await laptop.engine.save('attendance_marks', mark(laptop, dsa, yesterday));
  await syncAll(laptop);
  await syncRelease020(old, phone.transport);
  expect(await old.table('attendance_marks').count()).toBe(2);
  old.close();

  // Once it has closed, this version takes over.
  await syncAll(phone);
  await syncAll(laptop);
  for (const device of [phone, laptop]) {
    expect(await planOf(device)).toEqual([
      '2 09:00 10:00 -',
      '3 09:00 10:00 -',
      '5 09:00 10:00 -',
      'exam Quiz 2 2026-11-02 2026-11-02',
      'exam Viva 2026-11-02 2026-11-02',
    ]);
    expect(await shown(device, dsa, today)).toBe('present 1');
    expect(await shown(device, dsa, yesterday)).toBe('present 1');
  }
  const sent = push.mock.calls.flatMap(([changes]) => changes.map(({ opId }) => opId));
  expect(sent).toHaveLength(5);
  expect(new Set(sent).size).toBe(5);
});
