import { addDays, localDate, systemClock } from '@attendo/core';
import { expect, test } from 'vitest';
import { answerLost, mark, offline, openDevice, subject, type Device } from './device';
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
    let pulls = 0;
    for (; !writing.signal.aborted; pulls += 1) await reader.engine.sync();
    return pulls;
  })();
  await Promise.all(devices.map(({ engine }) => engine.sync()));
  writing.abort();
  expect(await reading).toBeGreaterThan(1);

  await Promise.all([reader, ...devices].map(({ engine }) => engine.sync()));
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

test('4.4.5 a push whose answer was lost goes again: nothing twice, and a newer change stays', async () => {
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
    expect(await device.db.attendance_marks.count()).toBe(2);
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
