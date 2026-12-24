import { expect, test, type Page } from '@playwright/test';
import { chooseSemesterOne, finishOnboarding, signIn, studentFor, TEST_MORNING } from './journeys';
import { appSettled, seriousAxeIssues } from './page-checks';

// Journey 2 (14.2) for a seeded student, against the local Supabase (14.1): Classes in list mode.
// The page's clock starts at 14.3's fixed time and runs on; the server's is the real one. Once the
// sync chip says all is saved (4.4.8), a new browser, whose device database is empty, signs in as
// the same student and finds the marks: they came back from the server.

/** The card of the subject with this short name (8.4). */
function card(page: Page, shortName: string) {
  return page
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading', { level: 2, name: shortName, exact: true }) });
}

function mark(page: Page, shortName: string, status: 'Present' | 'Absent' | 'No class') {
  return card(page, shortName).getByRole('button', { name: status });
}

const PRESSED = { pressed: true } as const;

test.describe('8.4 marking today’s classes', { tag: '@smoke' }, () => {
  test('14.2-2 ATT-F-010 ATT-F-011 A11Y-N-001 a student marks classes, sees each percentage follow, and finds the marks on another device', async ({
    page,
    browser,
  }, testInfo) => {
    test.slow();
    const student = studentFor('attendance', testInfo.project.name);
    await page.clock.install({ time: TEST_MORNING });
    await signIn(page, student);
    await expect(page).toHaveURL('/onboarding');
    await chooseSemesterOne(page);
    await finishOnboarding(page);
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'Classes' })
      .click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Classes');
    await expect(page.getByText(/^Tue, 15 Sep/u)).toBeVisible();
    // Semester I's subjects, A to Z by short name (Stage 2 D5).
    await expect(page.getByRole('heading', { level: 2 })).toHaveText([
      'DLCO',
      'DS Lab',
      'DSA',
      'Maths',
      'OS',
      'Python',
      'Python Lab',
    ]);

    await mark(page, 'DSA', 'Present').click();
    await expect(card(page, 'DSA')).toContainText('100%');
    await expect(card(page, 'DSA')).toContainText('On track');
    await expect(card(page, 'DSA')).toContainText("Don't miss the next class");

    await mark(page, 'OS', 'Absent').click();
    await expect(card(page, 'OS')).toContainText('0%');
    await expect(card(page, 'OS')).toContainText('Below 75%');
    await expect(card(page, 'OS')).toContainText('Attend the next 3');
    await card(page, 'OS').getByRole('button', { name: '×2, a double class: OS' }).click();
    await expect(card(page, 'OS')).toContainText('Attend the next 6');

    await mark(page, 'Maths', 'No class').click();
    await mark(page, 'Python', 'Present').click();
    await expect(card(page, 'Python')).toContainText('100%');
    // The pressed button again clears the mark.
    await mark(page, 'Python', 'Present').click();
    await expect(card(page, 'Python')).toContainText('0%');

    const expectMarks = async (on: Page) => {
      await expect(card(on, 'DSA').getByRole('button', PRESSED)).toHaveText(['Present']);
      await expect(card(on, 'OS').getByRole('button', PRESSED)).toHaveText(['×2', 'Absent']);
      await expect(card(on, 'Maths').getByRole('button', PRESSED)).toHaveText(['No class']);
      await expect(card(on, 'Python').getByRole('button', PRESSED)).toHaveCount(0);
      await expect(card(on, 'OS')).toContainText('Attend the next 6');
    };
    await expectMarks(page);
    await page.reload();
    await expectMarks(page);

    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      expect(await seriousAxeIssues(page), colorScheme).toEqual([]);
    }

    // The push waits 2 seconds after the last change; "Saved" means nothing is left to send.
    await expect(page.getByRole('status', { name: 'Sync status' })).toHaveText('Saved', {
      timeout: 15_000,
    });
    const other = await browser.newContext();
    const phone = await other.newPage();
    await phone.clock.install({ time: TEST_MORNING });
    await signIn(phone, student);
    await phone.goto('/app/classes');
    await appSettled(phone);
    await expectMarks(phone);
    await other.close();
  });
});
