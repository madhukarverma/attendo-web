import {
  addDays,
  cleanText,
  EVENT_NOTE_MAX_LENGTH,
  EVENT_TITLE_MAX_LENGTH,
  localDate,
  newId,
  SLOT_ROOM_MAX_LENGTH,
  systemClock,
} from '@attendo/core';
import {
  SYNC_TABLES,
  type PushOp,
  type PushResult,
  type RowInput,
  type SyncRow,
  type SyncTransport,
} from '@attendo/sync';
import { userPreferencesDefaults } from '@attendo/db';
import { FakeSyncServer } from '@attendo/sync/fake-server';
import { beforeAll, describe, expect, test } from 'vitest';
import { event, mark, openDevice, slot, subject, type Device } from './device';
import { chooseSemesterOne, newStudent, onboardedStudent } from './student';

// The rules of sync_push and sync_pull (4.4.5, 4.4.6): the real server's, against those of the
// stand-in that the tests of packages/sync run on. Both get the same changes and must answer the
// same, so what those tests prove of the engine holds with the real server, and a migration that
// changes a rule shows here.

const HOUR_MS = 60 * 60 * 1000;
const started = Date.now();
/** So many seconds into the hour before the test. */
const at = (seconds: number) => new Date(started - HOUR_MS + seconds * 1000).toISOString();
const day = (fromToday: number) => addDays(localDate(systemClock.now(), 'Asia/Kolkata'), fromToday);

function change(table: string, row: object, op: PushOp['op'] = 'upsert'): PushOp {
  return { opId: newId(), table, op, row: row as SyncRow };
}

/** The rows as every device gets them, page by page, without what each server writes its own way. */
async function pulled(server: SyncTransport): Promise<Record<string, unknown>[]> {
  const found: Record<string, unknown>[] = [];
  for (let cursor = 0; ;) {
    const { rows, maxSeq } = await server.pull(cursor, 2);
    if (rows.length === 0) return found;
    cursor = maxSeq;
    for (const { table, row } of rows) {
      const {
        deleted_at,
        client_updated_at,
        updated_at: _updated,
        created_at: _created,
        sync_seq: _seq,
        ...own
      } = row;
      const changed = Date.parse(String(client_updated_at));
      found.push({
        table,
        ...own,
        deleted: deleted_at !== null,
        // A time too far ahead becomes the server's own.
        changed: changed >= started ? 'on arrival' : changed,
      });
    }
  }
}

/** What a device holds, without the columns that the server sets; times as their instant. */
async function rowsOf({ db }: Device): Promise<Record<string, unknown>[]> {
  const tables = await Promise.all(
    SYNC_TABLES.map((table) => db.table<Record<string, unknown>, string>(table).toArray()),
  );
  return tables.flat().map(({ updated_at: _u, created_at: _c, sync_seq: _s, ...row }) => ({
    ...row,
    client_updated_at: Date.parse(String(row.client_updated_at)),
    archived_at: typeof row.archived_at === 'string' ? Date.parse(row.archived_at) : null,
  }));
}

describe('4.4.5 4.4.6 the server and its stand-in', () => {
  let own: Device;
  let other: Device;
  let real: SyncTransport;
  let fake: FakeSyncServer;

  beforeAll(async () => {
    const [student, neighbour] = await Promise.all([newStudent(), newStudent()]);
    // A mark's last day is the college's.
    await chooseSemesterOne(student.browser);
    [own, other] = await Promise.all([openDevice(student), openDevice(neighbour)]);
    real = own.transport;
    fake = new FakeSyncServer(own.userId, systemClock);
  });

  test('SEC-S-023 give the same answer to each change, and hold the same rows after it', async () => {
    const theirs = await other.engine.save('subjects', subject(other, 'Theirs'));
    await other.engine.sync();
    fake.writeAsServer('subjects', theirs, other.userId);

    const maths = subject(own, 'Maths');
    const sent = change('subjects', { ...maths, client_updated_at: at(10) });
    const older = change('subjects', { ...maths, name: 'Older', client_updated_at: at(9) });
    const monday = mark(own, maths.id, day(-1));
    const marked = (row: object, seconds: number) =>
      change('attendance_marks', { ...row, client_updated_at: at(seconds) });
    const monday9 = slot(own, maths.id);
    const placed = (row: object, seconds: number) =>
      change('timetable_slots', { ...row, client_updated_at: at(seconds) });
    const quiz = event(own);
    const planned = (row: object, seconds: number) =>
      change('personal_events', { ...row, client_updated_at: at(seconds) });
    /** So much of a row that the server has. */
    const part = ({ id }: { id: string }, changed: object) => ({
      id,
      user_id: own.userId,
      deleted_at: null,
      ...changed,
    });
    const gone = subject(own, 'Never sent');
    const preferred = (row: object, seconds: number) =>
      change('user_preferences', {
        id: own.userId,
        user_id: own.userId,
        client_updated_at: at(seconds),
        deleted_at: null,
        ...row,
      });

    const changes: Record<string, PushOp> = {
      'a new subject': sent,
      'the same change again': sent,
      'an older one': older,
      'the older one again': older,
      'another of the same moment': change('subjects', {
        ...maths,
        name: 'Mathematics',
        client_updated_at: at(10),
      }),
      'only a part of the row': change('subjects', {
        id: maths.id,
        user_id: own.userId,
        client_updated_at: at(11),
        deleted_at: null,
        target_percent: 80,
      }),
      'a row of another student': change('subjects', { ...theirs, client_updated_at: at(3_000) }),
      'the same as if it were one’s own': change('subjects', {
        ...theirs,
        user_id: own.userId,
        client_updated_at: at(3_000),
      }),
      'a table it doesn’t know': change('assessments', {
        id: newId(),
        user_id: own.userId,
        client_updated_at: at(12),
        deleted_at: null,
      }),
      'taking away what it never had': change(
        'subjects',
        { ...gone, client_updated_at: at(12) },
        'delete',
      ),
      'a mark': marked(monday, 13),
      'the mark changed': marked({ ...monday, status: 'absent', sessions: 2 }, 14),
      'a mark under another ID': marked({ ...monday, id: newId() }, 15),
      'a mark for another student’s subject': marked(mark(own, theirs.id, day(-1)), 15),
      'two sessions of "No class"': marked({ ...monday, status: 'cancelled', sessions: 2 }, 15),
      'a mark for tomorrow': marked(mark(own, maths.id, day(1)), 15),
      'a mark for the day after': marked(mark(own, maths.id, day(2)), 15),
      'the mark cleared': change(
        'attendance_marks',
        { ...monday, client_updated_at: at(16) },
        'delete',
      ),
      'and set again': marked({ ...monday, status: 'cancelled' }, 17),
      'a class': placed(monday9, 13),
      'the class at another time': placed({ ...monday9, weekday: 7, starts_at: '09:30' }, 14),
      'an older time for it': placed(monday9, 13),
      'only its room': placed(part(monday9, { room: 'B201' }), 15),
      'only an end before its start': placed(part(monday9, { ends_at: '09:30' }), 16),
      'a class that ends as it starts': placed(slot(own, maths.id, { ends_at: '09:00' }), 16),
      'a class of another student’s subject': placed(slot(own, theirs.id), 16),
      'the same, ending before it starts': placed(slot(own, theirs.id, { ends_at: '08:00' }), 16),
      'the class taken away': change(
        'timetable_slots',
        { ...monday9, client_updated_at: at(17) },
        'delete',
      ),
      'an event': planned(quiz, 13),
      'the event over some days': planned({ ...quiz, ends_on: '2026-11-04', note: 'Unit 1' }, 14),
      'an older day for it': planned(quiz, 13),
      'only a start after its end': planned(part(quiz, { starts_on: '2026-11-05' }), 15),
      'an event that ends before it starts': planned(event(own, { ends_on: '2026-11-01' }), 15),
      'the event taken away': change(
        'personal_events',
        { ...quiz, client_updated_at: at(16) },
        'delete',
      ),
      'and brought back as a day off': planned({ ...quiz, kind: 'holiday' }, 17),
      'the preferences': preferred(userPreferencesDefaults(), 13),
      'one of them': preferred({ theme: 'dark' }, 14),
      'an older choice': preferred({ theme: 'light' }, 13),
      'preferences under another ID': preferred({ ...userPreferencesDefaults(), id: newId() }, 15),
      'the subject taken away': change(
        'subjects',
        { ...maths, client_updated_at: at(18) },
        'delete',
      ),
      'a mark made before that was known': marked(mark(own, maths.id, day(-2)), 19),
      'a class made before that was known': placed(slot(own, maths.id, { room: 'Lab 2' }), 19),
      'the subject brought back, by a clock an hour ahead': change('subjects', {
        ...maths,
        client_updated_at: new Date(started + HOUR_MS).toISOString(),
      }),
      'an edit made before it arrived': change('subjects', { ...maths, client_updated_at: at(20) }),
    };

    const answers = async (server: SyncTransport) => {
      const given: Record<string, Omit<PushResult, 'opId'>> = {};
      for (const [what, op] of Object.entries(changes)) {
        const [result] = await server.push([op]);
        expect(result?.opId).toBe(op.opId);
        given[what] = { status: result?.status ?? 'rejected', code: result?.code };
      }
      return given;
    };
    const given = await answers(real);
    expect(given).toEqual(await answers(fake));
    expect(await pulled(real)).toEqual(await pulled(fake));
    // The list holds every kind of answer, so an empty or a refused one can't pass for the rest.
    expect(new Set(Object.values(given).map(({ status, code }) => code ?? status))).toEqual(
      new Set(['applied', 'stale', 'SYNC-203', 'ATT-301', 'TT-401', 'CAL-411']),
    );
  });
});

describe('SEC-S-007 what the device accepts, the server takes', () => {
  const longest = '\u{1F9EE}'.repeat(80);

  test('4.4.4 every kind of row at the limits of its columns', async () => {
    const student = await onboardedStudent('DSA');
    const { device: own } = student;
    const limits: Partial<RowInput<'subjects'>>[] = [
      { name: longest, code: '\u{1F9EE}'.repeat(12), credits: 99.9, lecture_hours: 200 },
      { name: 'x', code: 'y', credits: 0, lecture_hours: 0, target_percent: 1, type: 'lab' },
      { name: '\'); drop table subjects; --\n"\\', target_percent: 100, color_index: 7 },
      { name: '  \u0928\u094D\u092F\u093E\u092F\u200D ', credits: 0.1, type: 'other' },
      { archived_at: '2026-09-15T09:00:00.123456+05:30' },
    ];
    for (const row of limits) await own.engine.save('subjects', subject(own, 'Limit', row));
    const dsa = student.subjects[0]?.id ?? '';
    await own.engine.save('attendance_marks', mark(own, dsa, '2000-01-01', { sessions: 2 }));
    await own.engine.save('attendance_marks', mark(own, dsa, day(1), { status: 'cancelled' }));
    const allDay = { weekday: 7, starts_at: '00:00', ends_at: '23:59' };
    await own.engine.save(
      'timetable_slots',
      slot(own, dsa, { ...allDay, room: '\u{1F9EE}'.repeat(SLOT_ROOM_MAX_LENGTH) }),
    );
    await own.engine.save('timetable_slots', slot(own, dsa, { ends_at: '09:01', room: 'x' }));
    await own.engine.save(
      'personal_events',
      event(own, {
        starts_on: '2000-01-01',
        ends_on: '2099-12-31',
        title: '\u{1F9EE}'.repeat(EVENT_TITLE_MAX_LENGTH),
        note: '\u{1F9EE}'.repeat(EVENT_NOTE_MAX_LENGTH),
      }),
    );
    await own.engine.save('personal_events', event(own, { kind: 'deadline', title: ' x' }));
    await own.engine.save('user_preferences', {
      id: own.userId,
      user_id: own.userId,
      deleted_at: null,
      ...userPreferencesDefaults(),
      theme: 'dark',
      home_layout: { order: ['exams'], hidden: [] },
    });
    const kept = await rowsOf(own);
    await own.engine.sync();
    expect(await own.db.outbox.toArray()).toEqual([]);

    // Another device then has the very same, value for value.
    const second = await openDevice(student);
    await second.engine.sync();
    expect(await rowsOf(second)).toEqual(kept);
    expect(kept).toHaveLength(limits.length + 8);
  });

  test.each([
    ['a null character, as text copied from a PDF can have', 'Maths\u0000II'],
    ['half an emoji', 'Maths \uD83E'],
  ])('4.4.5 %s in a name never holds up the student’s other changes', async (_what, name) => {
    const { device: own, subjects } = await onboardedStudent('DSA');
    const dsa = subjects[0]?.id ?? '';
    // As the forms of release 0.1.1 let it in: it waits in the outbox with the character in it.
    const { id } = await own.engine.save('subjects', subject(own, name));
    await own.engine.save('attendance_marks', mark(own, dsa, day(0)));
    await own.engine.sync();
    expect(await own.engine.snapshot()).toMatchObject({ pending: 0, dead: 0, lastError: null });
    // The student's name for it, without what the server can't keep.
    expect((await own.db.subjects.get(id))?.name).toBe(cleanText(name));
  });
});
