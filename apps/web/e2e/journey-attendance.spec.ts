import { expect, test, type Page } from '@playwright/test';
import { chooseSemesterOne, finishOnboarding, signIn, studentFor, TEST_MORNING } from './journeys';
import { appSettled, seriousAxeIssues } from './page-checks';

// Journey 2 (14.2) for a seeded student, against the local Supabase (14.1): Classes in list mode,
// today and the days around it, and undoing with the toast. The page's clock starts at 14.3's
// fixed time and runs on; the server's is the real one. Once the sync chip says all is saved
// (4.4.8), a new browser, whose device database is empty, signs in as the same student and finds
// the marks: they came back from the server.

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

/** A day on the strip (8.4), by its text: "14 Sep", which the browsers write "14 Sept" too. */
function day(page: Page, date: string) {
  return page.getByRole('radio', { name: new RegExp(`^\\w{3}, ${date}`, 'u') });
}

/** How far the chosen day is from the middle of the strip, in pixels. */
function offCenter(page: Page): Promise<number> {
  return page.getByRole('radiogroup', { name: 'Day' }).evaluate((strip) => {
    const middle = (element: Element | null | undefined) => {
      const { left, width } = element?.getBoundingClientRect() ?? new DOMRect();
      return left + width / 2;
    };
    return Math.abs(middle(strip) - middle(strip.querySelector(':checked')?.parentElement));
  });
}

async function expectCentred(page: Page): Promise<void> {
  // It slides there, in Apple mode.
  await expect.poll(() => offCenter(page)).toBeLessThanOrEqual(1);
}

test.describe('8.4 marking classes', { tag: '@smoke' }, () => {
  test('14.2-2 ATT-F-010 ATT-F-011 ATT-F-012 ATT-F-030 A11Y-N-001 a student marks today and another day, sees each percentage follow, undoes with the toast, and finds the marks on another device', async ({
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

    const undo = page.getByRole('button', { name: 'Undo' });
    await test.step('ATT-F-030 undoes from the keyboard, which goes on where it was', async () => {
      await mark(page, 'DLCO', 'Present').press('Enter');
      await expect(page.getByText('Marked DLCO present')).toBeVisible();
      await expect(card(page, 'DLCO')).toContainText('100%');
      // The toast, then its action: sonner's own shortcut, which the region's name says.
      await page.keyboard.press('Alt+T');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      await expect(undo).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(card(page, 'DLCO')).toContainText('0%');
      await expect(undo).toHaveCount(0);
      await expect(mark(page, 'DLCO', 'Present')).toBeFocused();
    });

    const expectMarks = async (on: Page) => {
      await expect(card(on, 'DSA').getByRole('button', PRESSED)).toHaveText(['Present']);
      await expect(card(on, 'OS').getByRole('button', PRESSED)).toHaveText(['×2', 'Absent']);
      await expect(card(on, 'Maths').getByRole('button', PRESSED)).toHaveText(['No class']);
      await expect(card(on, 'Python').getByRole('button', PRESSED)).toHaveCount(0);
      await expect(card(on, 'DLCO').getByRole('button', PRESSED)).toHaveCount(0);
      await expect(card(on, 'OS')).toContainText('Attend the next 6');
    };
    await expectMarks(page);
    await page.reload();
    await expectMarks(page);
    await expectCentred(page);

    const today = page.getByRole('button', { name: /, back to today$/u });
    await test.step('ATT-F-012 marks yesterday, and an undo goes back to it', async () => {
      await day(page, '14 Sep').check();
      await expect(page).toHaveURL('/app/classes?date=2026-09-14');
      await expectCentred(page);
      await expect(card(page, 'DSA').getByRole('button', PRESSED)).toHaveCount(0);
      await mark(page, 'DSA', 'Absent').click();
      await expect(card(page, 'DSA')).toContainText('50%');
      await expect(day(page, '14 Sep')).toHaveAccessibleName(/, marked$/u);
      await today.click();
      await expect(page).toHaveURL('/app/classes');
      await expect(card(page, 'DSA').getByRole('button', PRESSED)).toHaveText(['Present']);
      await undo.click();
      await expect(page).toHaveURL('/app/classes?date=2026-09-14');
      await expect(card(page, 'DSA')).toContainText('100%');
      await expect(day(page, '14 Sep')).toHaveAccessibleName(/^Mon, 14 Sept?$/u);

      await mark(page, 'DSA', 'Absent').click();
      await expect(page.getByText('Marked DSA absent')).toBeVisible();
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme });
        expect(await seriousAxeIssues(page), colorScheme).toEqual([]);
      }
      // The day is in the address, so a reload keeps it.
      await page.reload();
      await expect(day(page, '14 Sep')).toBeChecked();
      await expect(card(page, 'DSA').getByRole('button', PRESSED)).toHaveText(['Absent']);
    });

    await test.step('ATT-F-012 goes to any day of the term: by a day, or by its date', async () => {
      await day(page, '14 Sep').press('ArrowRight');
      await expect(day(page, '15 Sep')).toBeFocused();
      await page.keyboard.press('ArrowRight');
      await expect(day(page, '16 Sep')).toBeChecked();
      await expect(page.getByText('You can mark this day when it comes.')).toBeVisible();
      await expect(mark(page, 'DSA', 'Present')).toBeDisabled();

      // The arrow key held down, without a connection. Safari stops an address that changes more
      // than 100 times in 10 seconds.
      await page.context().setOffline(true);
      for (let days = 0; days < 90; days++) await page.keyboard.press('ArrowRight');
      await expect(day(page, '15 Dec')).toBeChecked();
      await expect(page).toHaveURL('/app/classes?date=2026-12-15');
      await page.context().setOffline(false);

      await page.getByRole('textbox', { name: 'Choose a date' }).fill('2026-08-27');
      await expect(day(page, '27 Aug')).toBeChecked();
      await expectCentred(page);
      await expect(mark(page, 'DSA', 'Present')).toBeEnabled();
      await today.click();
      await expectMarks(page);
    });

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
    await day(phone, '14 Sep').check();
    await expect(card(phone, 'DSA').getByRole('button', PRESSED)).toHaveText(['Absent']);
    await other.close();
  });
});
