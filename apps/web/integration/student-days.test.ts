// @vitest-environment jsdom
import { addDays, dayPlan, mascotLine, type EventDetails, type SlotDetails } from '@attendo/core';
import { createSharedCopy, openSyncDatabase } from '@attendo/sync';
import { openRelease020, syncRelease020 } from '@attendo/sync/old-releases';
import type { PersistedClient } from '@tanstack/react-query-persist-client';
import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { changeSemesterAction } from '../src/features/onboarding/server/actions';
import { later } from '../src/test/later';
import { event, offline, slot, syncAll } from './device';
import { studentWithPage } from './page';
import { MCA, NITT, SEMESTER_2 } from './student';

// The student's days (spec 5.4, 5.5): their timetable, their own events and the college's calendar,
// from the server to what Classes, Home, the timetable and the calendar read of them. What a day
// makes of them is core's; the screens are the journeys' (e2e/).

// Classes has its day in the address (`?date=`); the server actions go on redirecting.
vi.mock('next/navigation', async (original) => ({
  ...(await original<object>()),
  ...(await import('../src/test/address')),
}));

type Page = Awaited<ReturnType<typeof studentWithPage>>['page'];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** The network, with every request to `path` held back until the returned function is called. */
function holding(path: string): () => void {
  const online = fetch;
  const { promise, settle } = later();
  vi.stubGlobal('fetch', async (...request: Parameters<typeof fetch>) => {
    if (addressOf(request).includes(path)) await promise;
    return online(...request);
  });
  return () => {
    settle(undefined);
  };
}

function addressOf([input]: Parameters<typeof fetch>): string {
  return input instanceof Request ? input.url : String(input);
}

/** Opens a page's timetable: "loading", or how many classes it has. */
function timetable(page: Page): string[] {
  return page.show(() => {
    const seen = page.useTimetable();
    return seen.state === 'ready' ? `${String(seen.value.classes.length)} classes` : seen.state;
  });
}

/** Opens Home, which never waits: what its days are made of so far, or null for a moment. */
function home(page: Page): string[] {
  return page.show(() => {
    const seen = page.useDaysSoFar();
    if (seen === null) return 'nothing yet';
    const { slots, events } = seen.days;
    return `${String(slots.length)} classes, ${events.length > 0 ? 'events' : 'no events'}`;
  });
}

/** Opens the calendar. `days()`: the student's, once they are known. */
function calendar(page: Page) {
  let known: ReturnType<Page['useStudentDays']>;
  page.show(() => {
    known = page.useStudentDays();
    return known.state;
  });
  return () => {
    if (known.state !== 'ready' || known.value === null) throw new Error(`It is ${known.state}.`);
    return known.value.days;
  };
}

/**
 * Opens Classes on a day. `said()`: the day's subjects with when their classes start, and after the
 * stroke those that are folded; `day()`: the screen's own.
 */
function classesOn(page: Page, date: string) {
  window.history.replaceState(null, '', `/app/classes?date=${date}`);
  let view: ReturnType<Page['useClasses']>;
  const said = page.show(() => {
    view = page.useClasses();
    if (view.state !== 'ready') return view.state;
    const { listed, folded } = view.day;
    const times = listed.map(({ name, classes }) =>
      [name, ...classes.map(({ startsAt }) => startsAt)].join(' '),
    );
    return `${times.join(', ')} | ${folded.map(({ name }) => name).join(', ')}`;
  });
  return {
    said: () => said.at(-1),
    day: () => {
      if (view.state !== 'ready') throw new Error(`It is ${view.state}.`);
      return view.day;
    },
  };
}

/** The dates of 2026 on which they have a class. */
function classDays(days: Parameters<typeof dayPlan>[1]): string[] {
  const year = Array.from({ length: 365 }, (_, day) => addDays('2026-01-01', day));
  return year.filter((date) => dayPlan(date, days).classes.length > 0);
}

const nine = (subjectId: string, weekday: number): SlotDetails => ({
  subjectId,
  weekday,
  startsAt: '09:00',
  endsAt: '10:00',
  room: null,
});
const TRIP: EventDetails = {
  title: 'Trip home',
  kind: 'holiday',
  startsOn: '2026-11-09',
  endsOn: '2026-11-10',
  note: null,
};

describe('4.4.6 a device that has none of it yet', () => {
  test('HOME-U-001 TT-F-001 a new one never says "No timetable yet", and Home doesn’t wait', async () => {
    const { device, page, subjectId } = await studentWithPage();
    await device.engine.save('timetable_slots', slot(device, subjectId));
    await device.engine.save('personal_events', event(device));
    await syncAll(device);

    const letPull = holding('sync_pull');
    const said = timetable(page);
    const homeSaid = home(page);
    await expect.poll(() => homeSaid).toEqual(['nothing yet', '0 classes, no events']);
    expect(said).toEqual(['loading']);
    letPull();
    await expect.poll(() => said).toEqual(['loading', '1 classes']);
    // The timetable and the events come together: a holiday's classes never show.
    await expect
      .poll(() => homeSaid)
      .toEqual(['nothing yet', '0 classes, no events', '1 classes, events']);
  });

  test('TT-F-001 a student without a timetable hears so, once the first pull has ended', async () => {
    const { page } = await studentWithPage();
    const said = timetable(page);
    await expect.poll(() => said).toEqual(['loading', '0 classes']);
  });

  test('4.4.6 15.7 updated from 0.2.0 and then offline, Classes and Home show at once', async () => {
    const { browser, device, page, subjectId } = await studentWithPage();
    const { userId } = device;
    await device.engine.save('timetable_slots', slot(device, subjectId));
    await syncAll(device);
    const before = page.show(() => page.useTermMarks().state);
    await expect.poll(() => before.at(-1)).toBe('ready');
    const { name } = openSyncDatabase(userId);
    const shared = createSharedCopy<PersistedClient>(openSyncDatabase(userId), () => undefined);
    const kept = async () => (await shared.restoreClient())?.clientState.queries ?? [];
    await expect
      .poll(async () => (await kept()).map(({ queryKey }) => queryKey[0]))
      .toEqual(['student', 'college']);

    // The same device as 0.2.0 would have left it: its database, with what its screens had asked.
    const copy = await shared.restoreClient();
    cleanup();
    await openSyncDatabase(userId).delete();
    const old = openRelease020(name);
    await old.table('shared').put({ key: 'queries', value: copy });
    await syncRelease020(old, device.transport);
    old.close();

    vi.stubGlobal('fetch', offline);
    const updated = await browser.load(userId);
    const classes = updated.show(() => {
      const term = updated.useTermMarks();
      if (term.state !== 'ready') return term.state;
      return `${String(term.value?.marks.subjects.length)} subjects`;
    });
    await expect.poll(() => classes).toEqual(['loading', '1 subjects']);
    const homeSaid = home(updated);
    await expect.poll(() => homeSaid).toEqual(['nothing yet', '0 classes, no events']);
    const said = timetable(updated);

    // Its timetable's page waits for a connection.
    vi.unstubAllGlobals();
    window.dispatchEvent(new Event('online'));
    await expect.poll(() => said).toEqual(['loading', '1 classes']);
    await expect.poll(() => homeSaid.at(-1)).toBe('1 classes, events');
  });
});

describe('5.5 the college’s calendar and the student’s own', () => {
  test('CAL-F-001 CAL-F-002 TT-F-001 a class each weekday has Semester I’s 68 days, less the student’s own holiday', async () => {
    const { device, page, subjectId } = await studentWithPage();
    const { userId } = device;
    const days = calendar(page);
    for (const weekday of [1, 2, 3, 4, 5]) await page.addSlot(userId, nine(subjectId, weekday));
    await expect.poll(() => classDays(days())).toHaveLength(68);
    expect(dayPlan('2026-11-24', days()).noClasses).toEqual({
      why: 'holiday',
      title: "Guru Nanak's Birthday",
    });
    expect(mascotLine('2026-11-04', days())).toEqual({
      line: 'exam',
      title: '2nd Assessment',
      dayOf: { day: 2, of: 3 },
    });

    const { id } = await page.addEvent(userId, TRIP);
    await expect.poll(() => classDays(days())).toHaveLength(66);
    await page.editEvent(userId, id, { ...TRIP, endsOn: '2026-11-09' });
    await expect.poll(() => classDays(days())).toHaveLength(67);
    // It reaches the student's other device without being asked, and goes there too.
    const elsewhere = async () => {
      await device.engine.sync();
      const [slots, [trip]] = await Promise.all([
        device.db.timetable_slots.count(),
        device.db.personal_events.toArray(),
      ]);
      return { slots, trip: trip?.deleted_at === null ? trip.ends_on : null };
    };
    await expect.poll(elsewhere).toEqual({ slots: 5, trip: '2026-11-09' });
    await page.deleteEvent(userId, id);
    await expect.poll(() => classDays(days())).toHaveLength(68);
    await expect.poll(elsewhere).toEqual({ slots: 5, trip: null });
  });

  test('CAL-F-001 5.5 Semester II has January’s calendar, without another semester’s events', async () => {
    const { browser, device, page } = await studentWithPage();
    await page.addEvent(device.userId, TRIP);
    await browser.send(() =>
      changeSemesterAction({ institutionId: NITT, programmeId: MCA, termId: SEMESTER_2 }),
    );
    const days = calendar(page);
    await expect
      .poll(() => mascotLine('2027-01-14', days()))
      .toEqual({ line: 'holiday', title: 'Pongal' });
    // The project reviews are Semester VI's.
    expect(mascotLine('2027-02-10', days())).toBeNull();
    // July's are gone, the student's own stay.
    expect(mascotLine('2026-11-24', days())).toBeNull();
    expect(mascotLine('2026-11-09', days())).toEqual({ line: 'holiday', title: TRIP.title });
  });

  test('PERF-N-008 4.6 it is asked for once a day, and opens without a connection', async () => {
    const { browser, device, page } = await studentWithPage();
    const { userId } = device;
    let days = calendar(page);
    await expect.poll(() => days().events).not.toEqual([]);
    const queries = async () =>
      JSON.stringify(await openSyncDatabase(userId).table('shared').toArray());
    await expect.poll(queries).toContain('Festember');
    cleanup();

    const asked: string[] = [];
    const online = fetch;
    vi.stubGlobal('fetch', (...request: Parameters<typeof fetch>) => {
      asked.push(new URL(addressOf(request)).pathname);
      return online(...request);
    });
    days = calendar(await browser.load(userId));
    await expect.poll(() => days().events).not.toEqual([]);
    await expect.poll(() => asked).toContain('/rest/v1/rpc/sync_pull');
    expect(asked).not.toContain('/rest/v1/calendar_events');
    cleanup();

    vi.stubGlobal('fetch', offline);
    days = calendar(await browser.load(userId));
    await expect.poll(() => days().events).not.toEqual([]);
  });
});

describe('4.4.5 what another device has done meanwhile', () => {
  test('TT-F-001 CAL-F-002 a class or an event that is gone there isn’t brought back by an edit here', async () => {
    const { device, page, subjectId } = await studentWithPage();
    const { userId } = device;
    const days = calendar(page);
    const monday = await page.addSlot(userId, nine(subjectId, 1));
    const tuesday = await page.addSlot(userId, nine(subjectId, 2));
    const trip = await page.addEvent(userId, TRIP);
    await expect.poll(() => days().slots).toHaveLength(2);
    await expect
      .poll(async () => {
        await device.engine.sync();
        return device.db.personal_events.count();
      })
      .toBe(1);

    await device.engine.remove('timetable_slots', monday.id);
    await device.engine.remove('personal_events', trip.id);
    await syncAll(device);
    window.dispatchEvent(new Event('focus'));
    await expect.poll(() => days().slots.map(({ id }) => id)).toEqual([tuesday.id]);
    expect(await page.editSlot(userId, monday.id, nine(subjectId, 3))).toBeNull();
    expect(await page.editEvent(userId, trip.id, TRIP)).toBeNull();

    const moved = await page.editSlot(userId, tuesday.id, { ...nine(subjectId, 4), room: 'B201' });
    expect(moved).toMatchObject({ weekday: 4, room: 'B201' });
    await expect.poll(() => days().slots).toMatchObject([{ weekday: 4, room: 'B201' }]);
    await page.deleteSlot(userId, tuesday.id);
    await expect.poll(() => days().slots).toEqual([]);
  });
});

describe('8.4 Classes on the student’s own days', () => {
  const MONDAY = '2026-09-07';
  const SATURDAY = '2026-09-12';

  test('8.4 4.4.6 TT-F-001 a timetable made on another device puts this one’s day in class order', async () => {
    const { browser, device, page, subjects } = await studentWithPage(
      'Algebra',
      'Biology',
      'Chemistry',
    );
    const { userId } = device;
    const [algebra = '', biology = '', chemistry = ''] = subjects.map(({ id }) => id);
    const { said, day } = classesOn(page, MONDAY);
    await expect.poll(said).toBe('Algebra, Biology, Chemistry | ');

    const classes = [
      slot(device, chemistry),
      slot(device, algebra, { starts_at: '11:00', ends_at: '11:50' }),
      slot(device, chemistry, { starts_at: '14:00', ends_at: '15:40' }),
      // The timetable's own word for a Saturday counts, not the college's weekend (D2).
      slot(device, biology, { weekday: 6 }),
    ];
    for (const one of classes) await device.engine.save('timetable_slots', one);
    await syncAll(device);
    window.dispatchEvent(new Event('focus'));
    await expect.poll(said).toBe('Chemistry 09:00 14:00, Algebra 11:00 | Biology');

    // An extra class of a folded one is marked, and reaches the other device.
    const extra = day().folded[0];
    if (!extra) throw new Error('Nothing is folded.');
    expect(await day().mark(extra, { status: 'present', sessions: 1 })).not.toBeNull();
    await expect
      .poll(async () => {
        await device.engine.sync();
        return (await device.db.attendance_marks.toArray()).map((row) => [
          row.subject_id,
          row.date,
        ]);
      })
      .toEqual([[biology, MONDAY]]);
    expect(day().folded.map(({ mark }) => mark?.status)).toEqual(['present']);

    cleanup();
    vi.stubGlobal('fetch', offline);
    const reopened = await browser.load(userId);
    const monday = classesOn(reopened, MONDAY);
    await expect.poll(monday.said).toBe('Chemistry 09:00 14:00, Algebra 11:00 | Biology');
    const saturday = classesOn(reopened, SATURDAY);
    await expect.poll(saturday.said).toBe('Biology 09:00 | Algebra, Chemistry');
  });

  test('5.5 CAL-F-002 a holiday unfolds the day, and an archived subject leaves it with its classes', async () => {
    const { device, page, subjects } = await studentWithPage('Algebra', 'Biology', 'Chemistry');
    const { userId } = device;
    const [algebra, , chemistry] = subjects;
    if (!algebra || !chemistry) throw new Error('No subjects.');
    await page.addSlot(userId, nine(chemistry.id, 1));
    await page.addSlot(userId, { ...nine(algebra.id, 1), startsAt: '08:00', endsAt: '08:50' });
    const { said, day } = classesOn(page, MONDAY);
    await expect.poll(said).toBe('Algebra 08:00, Chemistry 09:00 | Biology');

    const { id } = await page.addEvent(userId, { ...TRIP, startsOn: MONDAY, endsOn: MONDAY });
    await expect.poll(said).toBe('Algebra, Biology, Chemistry | ');
    expect(day().calendar.events).toContainEqual(
      expect.objectContaining({ id, title: TRIP.title }),
    );
    await page.deleteEvent(userId, id);
    await expect.poll(said).toBe('Algebra 08:00, Chemistry 09:00 | Biology');

    const archived = { ...algebra, archived_at: '2026-09-08T06:00:00+00:00' };
    await device.engine.save('subjects', archived);
    await syncAll(device);
    window.dispatchEvent(new Event('focus'));
    await expect.poll(said).toBe('Chemistry 09:00 | Biology');
  });
});
