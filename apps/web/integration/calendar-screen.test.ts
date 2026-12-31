// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { changeSemesterAction } from '../src/features/onboarding/server/actions';
import { event, offline, slot, syncAll, type Device } from './device';
import { studentWithPage, type PageBrowser } from './page';
import { MCA, NITT, SEMESTER_2 } from './student';

// The calendar's page (8.5) as a student uses it, by its buttons and fields, with all that is behind
// it: this browser's device database, sync, the server and the student's other device. Where the
// focus goes in a real browser, and the keys, are e2e/journey-calendar.spec.ts's.

vi.mock('next-intl/server', () => import('../src/test/intl'));
vi.mock('next/link', () => import('../src/test/link'));
vi.mock('next/navigation', async (original) => ({
  ...(await original<object>()),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

type Page = Awaited<ReturnType<PageBrowser['load']>>;

const user = userEvent.setup();

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** Opens the calendar at a day of the semester: the day on which the tests run may be none. */
async function openCalendar(page: Page, date: string): Promise<void> {
  window.history.replaceState(null, '', `/app/calendar?date=${date}`);
  const { CalendarScreen } = await import('../src/features/calendar');
  page.open(await CalendarScreen());
  await screen.findByRole('grid');
}

/**
 * What the chosen day's agenda says, or null while it is another day's. The tests may run on that
 * very day.
 */
function agenda(day: string): string | null {
  const name = (given: string) => given === day || given === `Today, ${day}`;
  return screen.queryByRole('region', { name })?.textContent ?? null;
}

/** Whether the month has a day with exactly this on it. */
const inMonth = (label: string) => screen.queryByRole('button', { name: label }) !== null;

const button = (name: string) => screen.findByRole('button', { name });
const sheet = async (name: string) => within(await screen.findByRole('dialog', { name }));
type Sheet = Awaited<ReturnType<typeof sheet>>;

async function fill(form: Sheet, label: string, value: string): Promise<void> {
  const field = form.getByLabelText(label);
  await user.clear(field);
  // Into a date field as its picker does.
  await user.click(field);
  await user.paste(value);
}

async function save(form: Sheet): Promise<void> {
  await user.click(form.getByRole('button', { name: 'Save' }));
  await expect.poll(() => screen.queryByRole('dialog')).toBeNull();
}

/** The events that another device of the student has, once it has synced. */
async function eventsOn(device: Device): Promise<string[]> {
  await device.engine.sync();
  const rows = await device.db.personal_events.toArray();
  return rows
    .filter((row) => row.deleted_at === null)
    .map((row) => `${row.title}, ${row.kind}, ${row.starts_on} to ${row.ends_on}`);
}

/** Has this page look for what the other device has sent. */
async function comeBack(device: Device): Promise<void> {
  await syncAll(device);
  window.dispatchEvent(new Event('focus'));
}

describe('CAL-F-002 the student’s own events, on this page and on their other device', () => {
  test('CAL-F-002 4.4.4 one that is added offline shows at once and is sent later; what the other device makes of it shows here', async () => {
    const { device, page } = await studentWithPage();
    await openCalendar(page, '2026-10-30');
    vi.stubGlobal('fetch', offline);
    await user.click(await button('Add event'));
    const added = await sheet('New event');
    await fill(added, 'Title', 'Lab viva');
    await fill(added, 'End date', '2026-11-01');
    await fill(added, 'Note (optional)', 'Room 204');
    await save(added);
    await expect.poll(() => agenda('Fri, 30 Oct')).toContain('Lab vivaExamAdded by you');
    expect(agenda('Fri, 30 Oct')).toContain('Fri, 30 Oct to Sun, 1 NovRoom 204');
    expect(inMonth('Sat, 31 Oct: Lab viva (Exam)')).toBe(true);
    await user.click(await button('Next month'));
    expect(inMonth('Sun, 1 Nov: Lab viva (Exam)')).toBe(true);
    expect(await eventsOn(device)).toEqual([]);

    vi.unstubAllGlobals();
    window.dispatchEvent(new Event('online'));
    await expect.poll(() => eventsOn(device)).toEqual(['Lab viva, exam, 2026-10-30 to 2026-11-01']);

    const [row] = await device.db.personal_events.toArray();
    if (row === undefined) throw new Error('It has no event.');
    await device.engine.save('personal_events', { ...row, title: 'Viva', ends_on: '2026-10-31' });
    await comeBack(device);
    await expect.poll(() => inMonth('Sun, 1 Nov')).toBe(true);
    expect(agenda('Fri, 30 Oct')).toContain('VivaExamAdded by youFri, 30 Oct to Sat, 31 Oct');
  });

  test('CAL-F-002 one that is moved here takes the page along; deleted here it is gone there too, and "Undo" brings it back', async () => {
    const { device, page } = await studentWithPage();
    await device.engine.save(
      'personal_events',
      event(device, {
        title: 'Trip',
        kind: 'event',
        starts_on: '2026-10-28',
        ends_on: '2026-10-28',
      }),
    );
    await syncAll(device);
    await openCalendar(page, '2026-10-28');
    await user.click(await button('Edit Trip'));
    const changed = await sheet('Edit event');
    // The end comes along.
    await fill(changed, 'Start date', '2026-11-12');
    await save(changed);
    await expect.poll(() => agenda('Thu, 12 Nov')).toContain('TripEventAdded by you');
    expect(inMonth('Thu, 12 Nov: Trip (Event)')).toBe(true);
    await expect.poll(() => eventsOn(device)).toEqual(['Trip, event, 2026-11-12 to 2026-11-12']);

    await user.click(await button('Edit Trip'));
    await user.click((await sheet('Edit event')).getByRole('button', { name: 'Delete' }));
    await screen.findByText('Trip deleted');
    await expect.poll(() => agenda('Thu, 12 Nov')).toContain('No events');
    await expect.poll(() => eventsOn(device)).toEqual([]);
    // Pressed twice, as a hasty thumb does, it is still one event, and the same.
    await user.dblClick(await button('Undo'));
    await expect.poll(() => agenda('Thu, 12 Nov')).toContain('TripEventAdded by you');
    await expect.poll(() => eventsOn(device)).toEqual(['Trip, event, 2026-11-12 to 2026-11-12']);
    expect(await device.db.personal_events.count()).toBe(1);
  });

  test('CAL-F-002 4.4.5 deleted on the other device while its form is open here, it closes the form and says so', async () => {
    const { device, page } = await studentWithPage();
    const row = event(device, { title: 'Trip', starts_on: '2026-11-12', ends_on: '2026-11-12' });
    await device.engine.save('personal_events', row);
    await syncAll(device);
    await openCalendar(page, '2026-11-12');
    await user.click(await button('Edit Trip'));
    await fill(await sheet('Edit event'), 'Title', 'Longer trip');
    await device.engine.remove('personal_events', row.id);
    await comeBack(device);
    await screen.findByText('Trip was deleted in the meantime.');
    await expect.poll(() => screen.queryByRole('dialog')).toBeNull();
    expect(agenda('Thu, 12 Nov')).toContain('No events');
    expect(await eventsOn(device)).toEqual([]);
  });

  test('CAL-F-001 CAL-F-002 5.4 a holiday of the student’s own calls off the classes of its day', async () => {
    const { device, page, subjectId } = await studentWithPage();
    // 12 Nov 2026 is a Thursday.
    const thursday = { weekday: 4, starts_at: '14:00', ends_at: '15:00', room: 'B201' };
    await device.engine.save('timetable_slots', slot(device, subjectId, thursday));
    await syncAll(device);
    await openCalendar(page, '2026-11-12');
    expect(agenda('Thu, 12 Nov')).toContain('ClassesDSA2:00 PM to 3:00 PMB201');
    await user.click(await button('Add event'));
    const added = await sheet('New event');
    await fill(added, 'Title', 'Wedding');
    await user.selectOptions(added.getByLabelText('Kind'), 'Holiday');
    await save(added);
    await expect.poll(() => agenda('Thu, 12 Nov')).toContain('ClassesNo classes: Wedding');
    await user.click(await button('Thu, 19 Nov: Compensation Assessment (Exam)'));
    expect(agenda('Thu, 19 Nov')).toContain('ClassesDSA2:00 PM to 3:00 PM');
  });
});

describe('CAL-F-001 the college’s events', () => {
  test('CAL-F-001 Semester II’s month has its own, not Semester VI’s, and none that a student can change', async () => {
    const { browser, page } = await studentWithPage();
    await browser.send(() =>
      changeSemesterAction({ institutionId: NITT, programmeId: MCA, termId: SEMESTER_2 }),
    );
    // The project reviews of Semester VI are on 10 to 12 Feb.
    await openCalendar(page, '2027-02-10');
    expect(inMonth('Wed, 10 Feb')).toBe(true);
    expect(agenda('Wed, 10 Feb')).toContain('EventsNo events');
    await user.click(await button('Previous month'));
    await user.click(await button('Thu, 14 Jan: Pongal (Holiday)'));
    expect(agenda('Thu, 14 Jan')).toContain('PongalHolidayFrom your college');
    expect(screen.queryByRole('button', { name: /^Edit/u })).toBeNull();
  });
});
