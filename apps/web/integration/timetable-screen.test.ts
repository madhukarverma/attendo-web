// @vitest-environment jsdom
import type { SlotDetails, SubjectDraft } from '@attendo/core';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { offline, slot, syncAll, type Device } from './device';
import { keptShared, studentWithPage, type PageBrowser } from './page';
import { MCA, NITT, SEMESTER_1, SEMESTER_2 } from './student';

// The weekly timetable (spec 8.5) with the student's other device beside it: what is typed in on
// the page, and what the page does when that device changes the same week meanwhile. How it looks,
// and a student on one device, are the journey's (e2e/journey-timetable.spec.ts).

vi.mock('next-intl/server', () => import('../src/test/intl'));

type Page = Awaited<ReturnType<PageBrowser['load']>>;

const user = userEvent.setup();

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function openTimetable(page: Page): Promise<void> {
  const { TimetableScreen } = await import('../src/features/timetable');
  page.open(await TimetableScreen());
}

/** The student comes back to this page, which syncs at once (4.4.7). */
function comeBack(): void {
  window.dispatchEvent(new Event('focus'));
}

const button = (name: string | RegExp) => screen.findByRole('button', { name });
const sheet = (title: string) =>
  screen.findByRole('dialog', { name: title }).then((dialog) => within(dialog));
type Sheet = Awaited<ReturnType<typeof sheet>>;

async function sheetGone(): Promise<void> {
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).toBeNull();
  });
}

interface Typed {
  subject?: string;
  day?: string;
  starts?: string;
  ends?: string;
  room?: string;
}

async function fillIn(form: Sheet, { subject, day, starts, ends, room }: Typed): Promise<void> {
  if (subject !== undefined) await user.selectOptions(form.getByLabelText('Subject'), subject);
  if (day !== undefined) await user.selectOptions(form.getByLabelText('Day'), day);
  for (const [label, text] of [
    ['Starts', starts],
    ['Ends', ends],
    ['Room (optional)', room],
  ] as const) {
    if (text === undefined) continue;
    await user.clear(form.getByLabelText(label));
    await user.type(form.getByLabelText(label), text);
  }
}

const press = (form: Sheet, name: string) => user.click(form.getByRole('button', { name }));

/** The week on this student's other device, once the server has told it. */
async function weekOf(device: Device): Promise<SlotDetails[]> {
  await syncAll(device);
  const rows = await device.db.timetable_slots.toArray();
  return rows
    .filter((row) => row.deleted_at === null)
    .map((row) => ({
      subjectId: row.subject_id,
      weekday: row.weekday,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      room: row.room,
    }));
}

const TUESDAY = { subject: 'DSA', day: 'Tuesday', starts: '10:00', ends: '11:00', room: 'Orion' };

describe('8.5 the timetable on two devices', () => {
  test('TT-F-001 a class typed in, changed, deleted and brought back is so on the other one', async () => {
    const { device, page, subjectId } = await studentWithPage();
    await openTimetable(page);

    await user.click(await button('Add a class'));
    await fillIn(await sheet('Add a class'), TUESDAY);
    await press(await sheet('Add a class'), 'Save');
    await sheetGone();
    const typed = { subjectId, weekday: 2, startsAt: '10:00', endsAt: '11:00', room: 'Orion' };
    await expect.poll(() => weekOf(device)).toEqual([typed]);

    await user.click(await button('DSA 10:00 AM to 11:00 AM Orion'));
    await fillIn(await sheet('Edit class'), { day: 'Saturday', ends: '12:30', room: ' ' });
    await press(await sheet('Edit class'), 'Save');
    await sheetGone();
    // Sent by itself above, two seconds later; from here on at once.
    comeBack();
    const moved = { ...typed, weekday: 6, endsAt: '12:30', room: null };
    await expect.poll(() => weekOf(device)).toEqual([moved]);

    await user.click(await button('DSA 10:00 AM to 12:30 PM'));
    await press(await sheet('Edit class'), 'Delete');
    await screen.findByRole('heading', { name: 'No timetable yet' });
    comeBack();
    await expect.poll(() => weekOf(device)).toEqual([]);
    // The toast takes a second press before it has gone.
    await user.dblClick(await button('Undo'));
    await button('DSA 10:00 AM to 12:30 PM');
    comeBack();
    await expect.poll(() => weekOf(device)).toEqual([moved]);
    expect(await device.db.timetable_slots.count()).toBe(1);
  });

  test('4.8 a week typed in without a connection opens again without one, and is sent later', async () => {
    const { browser, device, page } = await studentWithPage();
    await openTimetable(page);
    await button('Add a class');
    await expect.poll(() => keptShared(device.userId)).toContain('"college"');

    vi.stubGlobal('fetch', offline);
    await user.click(await button('Add a class'));
    await fillIn(await sheet('Add a class'), TUESDAY);
    await press(await sheet('Add a class'), 'Save');
    await sheetGone();
    await button(/^DSA 10:00 AM/u);
    cleanup();
    await openTimetable(await browser.load(device.userId));
    await button(/^DSA 10:00 AM/u);
    expect(await weekOf(device)).toEqual([]);

    vi.unstubAllGlobals();
    window.dispatchEvent(new Event('online'));
    await expect.poll(async () => (await weekOf(device)).length).toBe(1);
  });

  test('TT-F-001 a class that was deleted there while its sheet is open here is saved anew', async () => {
    const { device, page, subjectId } = await studentWithPage();
    const row = slot(device, subjectId, { room: 'Orion' });
    await device.engine.save('timetable_slots', row);
    await syncAll(device);
    await openTimetable(page);
    await user.click(await button('DSA 9:00 AM to 10:00 AM Orion'));
    const form = await sheet('Edit class');
    await fillIn(form, { ends: '10:30' });

    await device.engine.save('timetable_slots', { ...row, deleted_at: new Date().toISOString() });
    await syncAll(device);
    comeBack();
    // Behind the sheet, which keeps what was typed.
    await screen.findByRole('heading', { name: 'No timetable yet', hidden: true });
    await press(form, 'Save');
    await sheetGone();
    await expect
      .poll(() => weekOf(device))
      .toEqual([{ subjectId, weekday: 1, startsAt: '09:00', endsAt: '10:30', room: 'Orion' }]);
    expect(await device.db.timetable_slots.count()).toBe(2);
  });

  test('5.4 ATT-302 the open sheet follows that device: an overlap, and a subject put away', async () => {
    const { device, page, subjectId } = await studentWithPage();
    await openTimetable(page);
    await user.click(await button('Add a class'));
    const form = await sheet('Add a class');
    await fillIn(form, { ...TUESDAY, day: 'Monday', starts: '09:30', ends: '10:30' });
    expect(form.queryByText(/^Overlaps/u)).toBeNull();

    const row = slot(device, subjectId);
    await device.engine.save('timetable_slots', row);
    await syncAll(device);
    comeBack();
    await form.findByText('Overlaps with DSA 9:00 AM to 10:00 AM');

    const subject = await device.db.subjects.get(subjectId);
    if (subject === undefined) throw new Error('The device has no such subject.');
    const lab = { ...subject, id: crypto.randomUUID(), name: 'DSA Lab', course_id: null };
    await device.engine.save('subjects', { ...lab, code: null });
    await device.engine.save('subjects', { ...subject, archived_at: new Date().toISOString() });
    await syncAll(device);
    comeBack();
    await waitFor(() => {
      expect(form.queryByRole('option', { name: 'DSA' })).toBeNull();
    });
    await press(form, 'Save');
    expect(form.getByRole('alert').textContent).toBe('Choose a subject.');
    expect(document.activeElement).toBe(form.getByLabelText('Subject'));
    await fillIn(form, { subject: 'DSA Lab' });
    await press(form, 'Save');
    await sheetGone();
    await expect.poll(async () => (await weekOf(device)).length).toBe(2);
  });

  test('ACAD-F-002 5.4 after the move to the next semester the week is empty, with its subjects to choose', async () => {
    const { browser, device, page, subjectId } = await studentWithPage();
    const { userId } = device;
    await device.engine.save('timetable_slots', slot(device, subjectId));
    await syncAll(device);
    await openTimetable(page);
    await button('DSA 9:00 AM to 10:00 AM');

    // In another tab, say: nobody tells this page.
    const next = { id: SEMESTER_2, programmeId: MCA };
    const networks: SubjectDraft = {
      courseId: null,
      termId: SEMESTER_2,
      name: 'CN',
      code: null,
      type: 'theory',
      targetPercent: 75,
      lectureHours: null,
      credits: null,
      colorIndex: 0,
    };
    const moved = await browser.send(() =>
      page.moveSemester(userId, { institutionId: NITT, from: SEMESTER_1, next }, [networks]),
    );
    expect(moved).toEqual({ ok: true });
    await screen.findByRole('heading', { name: 'No timetable yet' });
    await user.click(await button('Add a class'));
    const form = await sheet('Add a class');
    await fillIn(form, { ...TUESDAY, subject: 'CN' });
    expect(form.queryByRole('option', { name: 'DSA' })).toBeNull();
    await press(form, 'Save');
    await button('CN 10:00 AM to 11:00 AM Orion');
    // The old one is kept with its subject.
    comeBack();
    await expect.poll(async () => (await weekOf(device)).length).toBe(2);
  });

  test('A11Y-N-001 the focus follows a class that is moved there, until it is deleted', async () => {
    const { device, page, subjectId } = await studentWithPage();
    const row = slot(device, subjectId);
    await device.engine.save('timetable_slots', row);
    await device.engine.save('timetable_slots', slot(device, subjectId, { ends_at: '11:00' }));
    await syncAll(device);
    await openTimetable(page);
    (await button('DSA 9:00 AM to 10:00 AM')).focus();

    await device.engine.save('timetable_slots', { ...row, weekday: 5, starts_at: '08:00' });
    await syncAll(device);
    comeBack();
    const moved = await button('DSA 8:00 AM to 10:00 AM');
    await waitFor(() => {
      expect(document.activeElement).toBe(moved);
    });
    await device.engine.save('timetable_slots', { ...row, deleted_at: new Date().toISOString() });
    await syncAll(device);
    comeBack();
    await waitFor(() => {
      expect(moved.isConnected).toBe(false);
    });
    expect(document.activeElement).toBe(await button('Add a class'));
  });
});
