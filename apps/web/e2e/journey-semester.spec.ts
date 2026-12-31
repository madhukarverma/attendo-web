import { expect, test } from '@playwright/test';
import { syncStatus } from './device';
import {
  atHome,
  card,
  chooseSemesterOne,
  finishOnboarding,
  mark,
  signIn,
  studentFor,
} from './journeys';
import { otherDevice } from './other-device';
import { appSettled, layoutShift, mainContent, seriousAxeIssues } from './page-checks';

// Journey 16 (14.2): the move to the next semester (ACAD-F-002) for a seeded student, against the
// local Supabase (14.1), and then January's calendar on Classes. The page's clock starts on 18 Dec
// 2026, the day after Semester I ends, and runs on; the server's is the real one. What reaches the
// server, and the student's other device, is integration/semester-move.test.ts's.

const DAY_AFTER = new Date('2026-12-18T09:00:00+05:30');
/** The first day of Semester II's classes, a Monday. */
const CLASSES_START = new Date('2027-01-04T09:00:00+05:30');
const PONGAL = new Date('2027-01-14T09:00:00+05:30');

test.describe('ACAD-F-002 moving to the next semester', { tag: '@smoke' }, () => {
  test('14.2-16 ACAD-F-002 ONB-F-003 HOME-F-003 5.5 a student puts it off, moves on 3 days later, finds the new subjects, and the old ones with their marks, and in January the new calendar on Classes', async ({
    page,
    browserName,
  }, testInfo) => {
    test.slow();
    await page.clock.install({ time: DAY_AFTER });
    const student = studentFor('semester move', testInfo.project.name);
    await signIn(page, student);
    await chooseSemesterOne(page);
    await finishOnboarding(page);

    const offer = page.getByRole('region', { name: 'Semester II starts on Mon, 4 Jan' });
    await expect(offer).toContainText('Set up your new subjects.');
    expect(await seriousAxeIssues(page)).toEqual([]);

    // Until the move, the last days of Semester I can still be put right.
    await page.goto('/app/classes?date=2026-12-17');
    await mark(page, 'DSA', 'Present').click();
    await expect(card(page, 'DSA')).toContainText('100%');
    await card(page, 'DSA').getByRole('link').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('DSA');
    const oldSubject = new URL(page.url()).pathname;

    await page.goto('/app');
    await offer.getByRole('button', { name: 'Later' }).click();
    await expect(offer).toBeHidden();
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    await page.reload();
    await atHome(page);
    await appSettled(page);
    await expect(offer).toBeHidden();

    await page.clock.setSystemTime(new Date('2026-12-21T09:00:00+05:30'));
    await page.reload();
    await expect(offer).toBeVisible();
    await appSettled(page);
    // PERF-N-001: the card comes late, and Home makes room for it without a jump.
    expect(await layoutShift(page)).toBeLessThanOrEqual(0.05);
    // PERF-N-002: nor does it become Home's main content, or the calendar's line, which would then be
    // as late as they are.
    await expect(page.getByText('Heads up: Last date for PAC meeting in 3 days.')).toBeVisible();
    if (browserName === 'chromium') expect(await mainContent(page)).toBe('100%');
    await offer.getByRole('link', { name: 'Set up Semester II' }).click();
    await expect(page.getByRole('heading', { name: 'Move to Semester II' })).toBeVisible();
    const courses = page.getByRole('group', { name: 'Courses this semester' });
    await expect(courses.getByRole('checkbox', { checked: true })).toHaveCount(7);
    for (const code of ['CA710', 'CA712', 'CA714', 'CA716', 'CA718', 'CA702', 'CA704']) {
      await expect(courses.getByRole('checkbox', { name: new RegExp(code, 'u') })).toBeChecked();
    }
    expect(await seriousAxeIssues(page)).toEqual([]);
    await page.getByRole('button', { name: 'Move to Semester II' }).click();

    await expect(page.getByRole('heading', { name: "You're in Semester II now" })).toBeFocused();
    await expect(page.getByText('Semester I is saved, with every mark.')).toBeVisible();
    await expect(page.getByRole('region', { name: 'College and semester' })).toContainText(
      'January 2027 session',
    );
    await expect(page.getByRole('button', { name: /^Edit /u })).toHaveCount(7);
    await expect(page.getByRole('button', { name: 'Move to the next semester' })).toHaveCount(0);
    await expect(syncStatus(page)).toHaveText('Saved', { timeout: 15_000 });
    expect(await seriousAxeIssues(page)).toEqual([]);

    // Classes has the new semester's, and the old subject its mark.
    const tabs = page.getByRole('navigation', { name: 'Main' });
    await tabs.getByRole('link', { name: 'Classes' }).click();
    await expect(page.getByRole('heading', { level: 2 })).toHaveText([
      'CN',
      'CN Lab',
      'DAA',
      'DBMS',
      'DBMS Lab',
      'OOP',
      'Stats',
    ]);
    await tabs.getByRole('link', { name: 'Home' }).click();
    await expect(page.getByRole('region', { name: 'Attendance' })).toContainText('0%');
    await expect(offer).toHaveCount(0);
    await page.goto(oldSubject);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('DSA');
    await expect(page.getByText('This subject is archived')).toBeVisible();
    await expect(page.getByRole('region', { name: 'History' })).toContainText('Present');
    await expect(page.getByRole('main')).toContainText('100.0%');

    const nextClass = page.getByRole('region', { name: 'Next class' });
    await test.step('5.5 HOME-F-002 the new timetable waits for the classes to start', async () => {
      const { addClasses } = await otherDevice(student);
      await addClasses([
        ['Database Management Systems', 1, '09:00', '09:50'],
        ['Computer Networks', 1, '10:00', '10:50'],
        ['Computer Networks', 4, '09:00', '09:50'],
      ]);
      // Still in December, on a Monday.
      await page.goto('/app');
      await expect(nextClass).toContainText("Classes haven't started yet");
    });

    const subjects = page.getByRole('main').getByRole('heading', { level: 2 });
    const day = (name: RegExp) =>
      page.getByRole('radiogroup', { name: 'Day' }).getByRole('radio', { name });
    // Nothing is marked in January here: the server goes by its real clock, so it would refuse a mark
    // (ATT-301) on one day that this runs, and take it on another.
    await test.step('HOME-F-003 8.4 on 4 Jan Classes says that they start, and begins with the day’s', async () => {
      await page.clock.setSystemTime(CLASSES_START);
      await page.goto('/app/classes');
      await expect(
        page.getByText('Classes start today. New semester, fresh streak.'),
      ).toBeVisible();
      await expect(day(/^Mon, 4 Jan, today, Institute reopens/u)).toBeChecked();
      await expect(subjects).toHaveText(['DBMS', 'CN']);
      await expect(
        page.getByRole('button', { name: "Not on today's timetable (5)" }),
      ).toBeVisible();
      expect(await seriousAxeIssues(page)).toEqual([]);
    });

    await test.step('5.5 HOME-F-003 a holiday of January has no classes', async () => {
      await page.clock.setSystemTime(PONGAL);
      await page.goto('/app/classes');
      await expect(page.getByText('Pongal. No classes today.')).toBeVisible();
      await expect(day(/^Thu, 14 Jan, today, Pongal$/u)).toBeChecked();
      await expect(day(/^Mon, 4 Jan, Institute reopens/u)).toBeVisible();
      await expect(subjects).toHaveCount(7);
      await page.goto('/app');
      await expect(nextClass).toContainText('No classes today: Pongal');
    });
  });
});
