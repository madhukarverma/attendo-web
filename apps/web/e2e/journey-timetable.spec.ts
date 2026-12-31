import { expect, test, type Locator, type Page } from '@playwright/test';
import { syncStatus } from './device';
import {
  atHome,
  card,
  chooseSemesterOne,
  finishOnboarding,
  mark,
  signIn,
  signInOnboarded,
  studentFor,
  TEST_MORNING,
} from './journeys';
import { appSettled, errorAlert, layoutShift, seriousAxeIssues, watchConsole } from './page-checks';

// Journey 5 (14.2) for a seeded student, against the local Supabase (14.1): they type a week in
// (8.5), and then Home, Classes and the calendar follow it through a day, until a holiday of their
// own empties that day on all of them. The page's clock starts at 9:00 on a day of Semester I and
// runs on; the server's is the real one. On phones the week shows one day at a time (Stage 3
// clarification k). What a second device changes meanwhile is integration/timetable-screen.test.ts's.

// In turn: they share the student.
test.describe.configure({ mode: 'default' });

/** 9:00 in India on a day with nothing in the college's calendar; Festember starts on the next one. */
const A_THURSDAY = new Date('2026-09-24T09:00:00+05:30');

const ADD = 'Add a class';

/** The sheet that adds a class, or the one that changes one. */
function sheet(page: Page, title: 'Add a class' | 'Edit class'): Locator {
  return page.getByRole('dialog', { name: title });
}

interface Typed {
  subject?: string;
  day?: string;
  starts?: string;
  ends?: string;
  room?: string;
}

async function fillIn(form: Locator, typed: Typed): Promise<void> {
  const { subject, day, starts, ends, room } = typed;
  if (subject !== undefined) await form.getByLabel('Subject').selectOption(subject);
  if (day !== undefined) await form.getByLabel('Day').selectOption(day);
  if (starts !== undefined) await form.getByLabel('Starts').fill(starts);
  if (ends !== undefined) await form.getByLabel('Ends').fill(ends);
  if (room !== undefined) await form.getByLabel('Room (optional)').fill(room);
}

async function save(form: Locator): Promise<void> {
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toBeHidden();
}

/** Adds a class; what `typed` leaves out stays as the sheet opens with it. */
async function add(page: Page, typed: Typed): Promise<void> {
  await page.getByRole('button', { name: ADD }).click();
  await fillIn(sheet(page, 'Add a class'), typed);
  await save(sheet(page, 'Add a class'));
}

/** A class of the week, by all its words. */
function lesson(page: Page, words: string): Locator {
  return page.getByRole('button', { name: words, exact: true });
}

/** A class where it can be seen: on phones, once its day is chosen. */
async function onDay(page: Page, isMobile: boolean, short: string): Promise<void> {
  if (!isMobile) return;
  // The radio itself is out of sight, below its words.
  await page.getByRole('radio', { name: short }).check({ force: true });
}

/** Goes on to another page as a student does: a phone's bar leaves two of them to the header's menu. */
async function goTo(
  page: Page,
  isMobile: boolean,
  name: 'Home' | 'Classes' | 'Calendar' | 'Timetable',
): Promise<void> {
  if (isMobile && (name === 'Calendar' || name === 'Timetable')) {
    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('menuitem', { name }).click();
  } else {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click();
  }
  if (name === 'Home') await atHome(page);
  else await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
}

/** The days that the week has a place for. */
function days(page: Page, isMobile: boolean): Locator {
  return isMobile
    ? page.getByRole('radiogroup', { name: 'Day of the week' }).locator('label')
    : page.getByRole('main').getByRole('heading', { level: 2 });
}

test.describe('8.5 the weekly timetable', { tag: '@smoke' }, () => {
  test('14.2-5 TT-F-001 5.4 TT-401 9.12 A11Y-N-001 a student types their week in, moves and deletes a class, and finds the week on another device', async ({
    page,
    browser,
    isMobile,
  }, testInfo) => {
    test.slow();
    const problems = watchConsole(page);
    const student = studentFor('timetable', testInfo.project.name);
    await page.clock.install({ time: TEST_MORNING });
    await signIn(page, student);
    await chooseSemesterOne(page);
    await finishOnboarding(page);
    await page.goto('/app/timetable');
    await expect(page.getByRole('heading', { name: 'No timetable yet' })).toBeVisible();
    await expect(page.getByText("Add your weekly classes to see what's next.")).toBeVisible();
    expect(await seriousAxeIssues(page)).toEqual([]);

    const adding = sheet(page, 'Add a class');
    await test.step('TT-401 a class says what it misses, and that it can’t end before it starts', async () => {
      await page.getByRole('button', { name: ADD }).click();
      // Today is Tuesday.
      await expect(adding.getByLabel('Day')).toHaveValue('2');
      await adding.getByRole('button', { name: 'Save' }).click();
      await expect(adding.getByLabel('Subject')).toBeFocused();
      await expect(adding.getByRole('alert')).toHaveText(
        'Choose a subject. Give the class a start time. Give the class an end time.',
      );
      await fillIn(adding, { subject: 'Data Structures and Applications', day: 'Monday' });
      await fillIn(adding, { starts: '10:30', ends: '10:20', room: 'Orion' });
      await adding.getByRole('button', { name: 'Save' }).click();
      await expect(adding.getByLabel('Ends')).toBeFocused();
      await expect(errorAlert(page, 'Start time must be before end time.')).toBeAttached();
      await expect(adding.getByText('(TT-401)')).toBeVisible();
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme });
        expect(await seriousAxeIssues(page), colorScheme).toEqual([]);
      }
      await fillIn(adding, { ends: '11:20' });
      await save(adding);
      await expect(lesson(page, 'DSA 10:30 AM to 11:20 AM Orion')).toBeVisible();
      await expect(page.getByRole('button', { name: ADD })).toBeFocused();
    });

    await test.step('A11Y-N-001 the only class deleted and brought back never takes the focus with it', async () => {
      const undo = page.getByRole('button', { name: 'Undo' });
      const focus = page.getByRole('main').locator(':focus');
      await lesson(page, 'DSA 10:30 AM to 11:20 AM Orion').click();
      await sheet(page, 'Edit class').getByRole('button', { name: 'Delete' }).click();
      await expect(page.getByRole('heading', { name: 'No timetable yet' })).toBeVisible();
      await expect(focus).toHaveText(ADD);
      await undo.click();
      await expect(lesson(page, 'DSA 10:30 AM to 11:20 AM Orion')).toBeVisible();
      await expect(undo).toHaveCount(0);
      await expect(focus).toBeVisible();
    });

    await test.step('TT-F-001 the next class starts where the day’s last one ends', async () => {
      await page.getByRole('button', { name: ADD }).click();
      if (isMobile) {
        // The day of the class before.
        await expect(adding.getByLabel('Day')).toHaveValue('1');
        await expect(adding.getByLabel('Starts')).toHaveValue('11:20');
      }
      await fillIn(adding, { subject: 'Operating Systems', day: 'Monday' });
      await fillIn(adding, { starts: '11:20', ends: '12:10' });
      await save(adding);
    });
    await add(page, {
      subject: 'Problem Solving Lab using Python',
      day: 'Tuesday',
      starts: '13:30',
      ends: '16:00',
    });
    await expect(days(page, isMobile)).toHaveText(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);

    await test.step('5.4 one that overlaps another says so, and can still be saved', async () => {
      await page.getByRole('button', { name: ADD }).click();
      await fillIn(adding, { subject: 'Operating Systems', day: 'Monday' });
      await fillIn(adding, { starts: '10:00', ends: '10:31' });
      await expect(adding.getByRole('status')).toContainText(
        'Overlaps with DSA 10:30 AM to 11:20 AM',
      );
      await expect(adding.getByRole('status')).toContainText('You can still save it.');
      await fillIn(adding, { ends: '10:30' });
      await expect(adding.getByRole('status')).toBeEmpty();
      await fillIn(adding, { ends: '11:00' });
      expect(await seriousAxeIssues(page)).toEqual([]);
      await save(adding);
      await expect(lesson(page, 'OS 10:00 AM to 11:00 AM')).toBeVisible();
      await expect(lesson(page, 'DSA 10:30 AM to 11:20 AM Orion')).toBeVisible();
    });

    await test.step('TT-F-001 a Saturday class brings its day', async () => {
      await add(page, {
        subject: 'Data Structures Lab using C',
        day: 'Saturday',
        starts: '09:00',
        ends: '12:00',
      });
      await expect(days(page, isMobile)).toHaveText(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
      await expect(lesson(page, 'DS Lab 9:00 AM to 12:00 PM')).toBeVisible();
    });

    const editing = sheet(page, 'Edit class');
    await test.step('A11Y-N-001 a class is moved with the keyboard alone, and keeps the focus', async () => {
      await onDay(page, isMobile, 'Mon');
      await lesson(page, 'OS 10:00 AM to 11:00 AM').press('Enter');
      await expect(editing.getByLabel('Subject')).toHaveValue(/./u);
      await expect(editing.getByLabel('Starts')).toHaveValue('10:00');
      await fillIn(editing, { day: 'Wednesday', starts: '14:00', ends: '14:50', room: 'Lyra' });
      await editing.getByLabel('Room (optional)').press('Enter');
      await expect(editing).toBeHidden();
      const moved = lesson(page, 'OS 2:00 PM to 2:50 PM Lyra');
      await expect(moved).toBeVisible();
      await expect(moved).toBeFocused();
      await expect(lesson(page, 'OS 10:00 AM to 11:00 AM')).toHaveCount(0);
    });

    await test.step('TT-F-001 a class is deleted, and the toast brings it back', async () => {
      await onDay(page, isMobile, 'Sat');
      const lab = lesson(page, 'DS Lab 9:00 AM to 12:00 PM');
      const remove = async () => {
        await lab.click();
        await editing.getByRole('button', { name: 'Delete' }).click();
        await expect(editing).toBeHidden();
        await expect(page.getByText('DS Lab deleted')).toBeVisible();
        await expect(lab).toHaveCount(0);
        await expect(days(page, isMobile)).toHaveCount(5);
        await expect(page.getByRole('button', { name: ADD })).toBeFocused();
      };
      await remove();
      await page.getByRole('button', { name: 'Undo' }).click();
      await expect(lab).toBeVisible();
      await expect(days(page, isMobile)).toHaveCount(6);
      await remove();
    });

    const week: Record<string, string[]> = {
      Mon: ['DSA 10:30 AM to 11:20 AM Orion', 'OS 11:20 AM to 12:10 PM'],
      Tue: ['Python Lab 1:30 PM to 4:00 PM'],
      Wed: ['OS 2:00 PM to 2:50 PM Lyra'],
    };
    const expectWeek = async (on: Page) => {
      await expect(on.locator('[data-class]')).toHaveCount(4);
      for (const [day, classes] of Object.entries(week)) {
        await onDay(on, isMobile, day);
        for (const words of classes) await expect(lesson(on, words)).toBeVisible();
      }
    };
    await expectWeek(page);
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      expect(await seriousAxeIssues(page), colorScheme).toEqual([]);
    }
    await expect(syncStatus(page)).toHaveText('Saved', { timeout: 15_000 });
    await page.reload();
    await appSettled(page);
    // PERF-N-001: the week comes in the place of its skeleton.
    expect(await layoutShift(page)).toBeLessThanOrEqual(0.05);
    await expectWeek(page);
    expect(problems).toEqual([]);

    const other = await browser.newContext();
    const elsewhere = await other.newPage();
    await elsewhere.clock.install({ time: TEST_MORNING });
    await signInOnboarded(elsewhere, student);
    await elsewhere.goto('/app/timetable');
    await appSettled(elsewhere);
    await expectWeek(elsewhere);
    await other.close();
  });

  test('14.2-5 5.4 5.5 HOME-F-002 HOME-F-003 CAL-F-001 CAL-F-002 a day’s classes are on Home, in Classes and in the calendar as its hours go by, and a holiday of one’s own empties it on all of them', async ({
    page,
    isMobile,
  }, testInfo) => {
    test.slow();
    const problems = watchConsole(page);
    await page.clock.install({ time: A_THURSDAY });
    await signInOnboarded(page, studentFor('timetable', testInfo.project.name));
    const go = (name: Parameters<typeof goTo>[2]) => goTo(page, isMobile, name);
    const next = page.getByRole('region', { name: 'Next class' });
    const attendance = page.getByRole('region', { name: 'Attendance' });
    const subjects = page.getByRole('main').getByRole('heading', { level: 2 });
    /** The chosen day's part of the calendar: today's, unless another is pressed. */
    const today = page.getByRole('region', { name: /^Today, Thu, 24 Sept?$/u });

    await test.step('5.4 HOME-F-002 a class added in the timetable is Home’s, Classes’ and the calendar’s', async () => {
      await go('Timetable');
      const dsa = { subject: 'Data Structures and Applications', day: 'Thursday', room: 'Orion' };
      await add(page, { ...dsa, starts: '09:00', ends: '09:50' });
      const os = { subject: 'Operating Systems', day: 'Thursday' };
      await add(page, { ...os, starts: '11:00', ends: '11:50' });
      await go('Home');
      await expect(next).toContainText('Now: DSA, Orion, until 9:50 AM');
      await expect(attendance).toContainText('2 classes today, 0 marked');
      await go('Classes');
      await expect(subjects).toHaveText(['DSA', 'OS']);
      await expect(card(page, 'OS')).toContainText('11:00 AM to 11:50 AM');
      await mark(page, 'DSA', 'Present').click();
      await expect(page.getByText('Marked DSA present')).toBeVisible();
      await go('Calendar');
      await expect(today.getByRole('listitem')).toHaveText([/^DSA.*Orion$/u, /^OS/u]);
    });

    await test.step('5.4 between two classes Home has the next one, also once it is moved, and after the last none', async () => {
      await go('Home');
      await expect(attendance).toContainText('2 classes today, 1 marked');
      await page.clock.fastForward('01:00:00');
      await expect(next).toContainText('Next: OS at 11:00 AM');
      await go('Timetable');
      await onDay(page, isMobile, 'Thu');
      await lesson(page, 'OS 11:00 AM to 11:50 AM').click();
      const editing = sheet(page, 'Edit class');
      await fillIn(editing, { starts: '12:00', ends: '12:50', room: 'Lyra' });
      await save(editing);
      await go('Home');
      await expect(next).toContainText('Next: OS at 12:00 PM in Lyra');
      await page.clock.fastForward('03:00:00');
      await expect(next).toContainText('No more classes today');
      await expect(attendance).toContainText('2 classes today, 1 marked');
    });

    await test.step('5.5 CAL-F-002 a holiday of one’s own empties the day on all three, and keeps the mark', async () => {
      await go('Calendar');
      await page.getByRole('button', { name: 'Add event' }).click();
      const event = page.getByRole('dialog', { name: 'New event' });
      await event.getByLabel('Title').fill('Founders’ Day');
      await event.getByLabel('Kind').selectOption('Holiday');
      await save(event);
      await expect(today).toContainText('No classes: Founders’ Day');
      await go('Home');
      await expect(next).toContainText('No classes today: Founders’ Day');
      await expect(attendance).toContainText('No classes today: Founders’ Day');
      await expect(page.getByText('Founders’ Day. No classes today.')).toBeVisible();
      await go('Classes');
      await expect(page.getByText('Founders’ Day. No classes today.')).toBeVisible();
      await expect(subjects).toHaveCount(7);
      await expect(mark(page, 'DSA', 'Present')).toHaveAttribute('aria-pressed', 'true');
      // The week itself keeps its classes.
      await go('Timetable');
      await onDay(page, isMobile, 'Thu');
      await expect(lesson(page, 'OS 12:00 PM to 12:50 PM Lyra')).toBeVisible();
    });

    await test.step('CAL-F-002 without the holiday the day has its classes again', async () => {
      await go('Calendar');
      await today.getByRole('button', { name: 'Edit Founders’ Day' }).click();
      const editing = page.getByRole('dialog', { name: 'Edit event' });
      await editing.getByRole('button', { name: 'Delete' }).click();
      await expect(editing).toBeHidden();
      await expect(today.getByRole('listitem')).toHaveText([/^DSA/u, /^OS.*Lyra$/u]);
      await go('Classes');
      await expect(subjects).toHaveText(['DSA', 'OS']);
      await expect(syncStatus(page)).toHaveText('Saved', { timeout: 15_000 });
    });
    expect(problems).toEqual([]);
  });
});
