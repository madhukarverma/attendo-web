// @vitest-environment jsdom
import type { SubjectDraft } from '@attendo/core';
import { openSyncDatabase } from '@attendo/sync';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { TermMarks } from '../src/features/attendance/term-marks';
import {
  changeSemesterAction,
  finishOnboardingAction,
} from '../src/features/onboarding/server/actions';
import { signOutAction } from '../src/features/auth/server/actions';
import type { SyncSession } from '../src/lib/sync/coordinate';
import { mark, offline, openDevice, type Device } from './device';
import { PageBrowser } from './page';
import {
  chooseSemesterOne,
  MCA,
  newStudent,
  NITT,
  onboardedStudent,
  SEMESTER_1,
  SEMESTER_2,
  signIn,
} from './student';

// Saving, syncing and signing out from the app's pages (4.4), with the browser's own session
// cookie and device database, against the real server. Another device of the student's shows what
// has arrived there. The screens are the journeys' (e2e/).

const DAY = '2026-11-02';
const PRESENT = { status: 'present', sessions: 1 } as const;

const running: SyncSession[] = [];
afterEach(async () => {
  vi.unstubAllGlobals();
  await Promise.all(running.splice(0).map((session) => session.stop()));
});

/** A student with one subject, signed in on this document's browser too, with a page of theirs. */
async function studentWithPage() {
  const { browser: _, device, subjects, ...account } = await onboardedStudent('DSA');
  const browser = new PageBrowser();
  await signIn(browser, account);
  const [{ id: subjectId } = { id: '' }] = subjects;
  const place = { subjectId, date: DAY, timezone: 'Asia/Kolkata' };
  return { account, browser, device, place, page: await browser.load(device.userId) };
}

/** The days marked on the server, which any other device of the student's would get. */
async function marksOnServer({ supabase }: Device): Promise<string[]> {
  const { data } = await supabase.from('attendance_marks').select('date').is('deleted_at', null);
  return (data ?? []).map(({ date }) => date).sort();
}

describe('4.4 a page of the app', () => {
  test('AUTH-F-005 4.4.7 whose session’s hour is over renews it, and the mark goes up', async () => {
    const { browser, device, page, place } = await studentWithPage();
    browser.anHourLater();
    const before = browser.refreshToken();

    const session = page.startSync();
    running.push(session);
    await expect.poll(() => page.heard.snapshot?.chip.state).toBe('saved');
    await expect.poll(() => openSyncDatabase(device.userId).subjects.count()).toBe(1);
    expect(await page.saveMark(device.userId, place, PRESENT)).toBeNull();
    session.changed();
    await expect.poll(() => marksOnServer(device)).toEqual([DAY]);
    expect(browser.refreshToken()).not.toBe(before);
    // The server's pages know the new one too.
    expect(await browser.open('/app')).toBe('/app');
  });

  test('4.4.8 shows what the student marks on another device, once it syncs', async () => {
    const { device, page, place } = await studentWithPage();
    const session = page.startSync();
    running.push(session);
    const seen: (TermMarks | null)[] = [];
    const stop = page.watchTermMarks(
      device.userId,
      SEMESTER_1,
      (term) => seen.push(term),
      (error) => {
        throw error;
      },
    );
    await expect.poll(() => seen.at(-1)?.subjects.length).toBe(1);
    expect(seen.at(-1)?.marks).toEqual([]);

    await device.engine.save('attendance_marks', mark(device, place.subjectId, DAY));
    await device.engine.sync();
    session.sync();
    await expect.poll(() => seen.at(-1)?.marks).toMatchObject([{ date: DAY, status: 'present' }]);
    stop();
  });

  test('ONB-F-003 step 3 has the subjects on the server before it goes on, whatever is ticked again', async () => {
    const student = await newStudent();
    await chooseSemesterOne(student.browser);
    const device = await openDevice(student);
    const browser = new PageBrowser();
    await signIn(browser, student);
    const page = await browser.load(device.userId);
    const draft = (name: string): SubjectDraft => ({
      termId: SEMESTER_1,
      courseId: null,
      name,
      code: null,
      type: 'theory',
      targetPercent: 75,
      lectureHours: null,
      credits: null,
      colorIndex: 0,
    });
    const names = async () => {
      const { data } = await device.supabase.from('subjects').select('name').is('deleted_at', null);
      return (data ?? []).map(({ name }) => name).sort();
    };

    // No connection at first: nothing is lost, and the next try sends what is ticked by then.
    vi.stubGlobal('fetch', offline);
    expect(
      await page.saveSubjects(device.userId, SEMESTER_1, [draft('DSA'), draft('DBMS')]),
    ).toEqual({ ok: false, code: 'SYNC-201' });
    vi.unstubAllGlobals();
    expect(await names()).toEqual([]);
    expect(
      await page.saveSubjects(device.userId, SEMESTER_1, [draft('DBMS'), draft('Networks')]),
    ).toEqual({ ok: true });
    expect(await names()).toEqual(['DBMS', 'Networks']);
    expect(await browser.send(finishOnboardingAction)).toBe('/app?welcome=1');
  });

  test('4.6 reads the student and their college, as they are after a change of semester', async () => {
    const { browser, device, page } = await studentWithPage();
    const { userId } = device;
    expect(await page.fetchStudent(userId)).toEqual({
      displayName: 'Asha Rao',
      institutionId: NITT,
      programmeId: MCA,
      term: { id: SEMESTER_1, semester: 1, startsOn: '2026-08-13', endsOn: '2026-12-17' },
    });
    const { courses, ...college } = await page.fetchCollege(userId, NITT, MCA);
    expect(college).toEqual({
      timezone: 'Asia/Kolkata',
      weekendDays: [6, 7],
      minAttendancePercent: 75,
    });
    expect(courses).not.toEqual([]);

    const choice = { institutionId: NITT, programmeId: MCA, termId: SEMESTER_2 };
    await browser.send(() => changeSemesterAction(choice));
    expect(await page.fetchStudent(userId)).toMatchObject({ term: { semester: 2 } });
    browser.forgetCookies();
    await expect(page.fetchStudent(userId)).rejects.toThrow('session');
  });
});

describe('4.4.9 two students on one browser', () => {
  test('SEC-S-023 what the first one has not sent yet waits for them, and never goes up as the other’s', async () => {
    const first = await studentWithPage();
    const { browser, device, page, place } = first;
    const { userId } = device;
    const session = page.startSync();
    running.push(session);
    await expect.poll(() => openSyncDatabase(userId).subjects.count()).toBe(1);

    // Their session ends without a sign-out, with a mark saved while there was no connection.
    vi.stubGlobal('fetch', offline);
    await page.saveMark(userId, place, PRESENT);
    vi.unstubAllGlobals();
    browser.forgetCookies();
    const second = await onboardedStudent('DBMS');
    await signIn(browser, second);

    // The first one's page is still open in a tab, and tries again.
    session.sync();
    await expect.poll(() => page.heard.snapshot?.lastError).toBe('SYNC-202');
    const theirs = await browser.load(second.device.userId);
    const other = theirs.startSync();
    running.push(other);
    await expect.poll(() => openSyncDatabase(second.device.userId).subjects.count()).toBe(1);
    expect(await marksOnServer(second.device)).toEqual([]);
    expect(await marksOnServer(device)).toEqual([]);
    // Not even tried: after five refusals a change is set aside (SYNC-204).
    expect(await openSyncDatabase(userId).outbox.toArray()).toMatchObject([{ attempts: 0 }]);

    await browser.send(signOutAction);
    await signIn(browser, first.account);
    running.push((await browser.load(userId)).startSync());
    await expect.poll(() => marksOnServer(device)).toEqual([DAY]);
    expect(await marksOnServer(second.device)).toEqual([]);
  });
});

describe('AUTH-F-006 signing out', () => {
  test('SYNC-205 sends what waits first, then leaves nothing on the device; it is all back at the next sign-in', async () => {
    const { account, browser, device, page, place } = await studentWithPage();
    const { userId } = device;
    const session = page.startSync();
    running.push(session);
    await expect.poll(() => openSyncDatabase(userId).subjects.count()).toBe(1);
    const leaving = {
      userId,
      generation: 0,
      sync: () => undefined,
      retry: () => Promise.resolve(),
      leave: (clear: () => Promise<void>) => session.signOut(clear),
      rejoin: () => undefined,
    };

    vi.stubGlobal('fetch', offline);
    await page.saveMark(userId, place, PRESENT);
    // Without a connection the student is asked first: one change would be lost.
    expect(await page.leaveDevice(leaving, 0)).toBe(1);
    vi.unstubAllGlobals();
    expect(await page.leaveDevice(leaving, 0)).toBe(0);
    expect(await browser.send(signOutAction)).toEqual({ ok: true });
    expect(browser.holdsSession()).toBe(false);
    expect((await indexedDB.databases()).map(({ name }) => name)).not.toContain(
      openSyncDatabase(userId).name,
    );
    expect(await marksOnServer(device)).toEqual([DAY]);

    await signIn(browser, account);
    running.push((await browser.load(userId)).startSync());
    const db = openSyncDatabase(userId);
    await expect.poll(() => db.attendance_marks.toArray()).toMatchObject([{ date: DAY }]);
  });
});
