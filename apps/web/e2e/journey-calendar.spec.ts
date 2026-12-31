import { expect, test, type Locator, type Page } from '@playwright/test';
import { syncStatus } from './device';
import { card, signInOnboarded, studentFor, TEST_MORNING } from './journeys';
import { appSettled, seriousAxeIssues, tabOrder } from './page-checks';

// The calendar (8.5) for a seeded student, against the local Supabase (14.1): the college's month,
// an exam of the student's own over the end of a month, added, changed, deleted and brought back,
// and the way from a day to Classes. The page's clock starts at 14.3's fixed time and runs on. What
// reaches the server and the student's other device is integration/calendar-screen.test.ts's.

// In turn: they share the student.
test.describe.configure({ mode: 'default' });

/** A day of the month that shows, by its text: "14 Sep", which the browsers write "14 Sept" too. */
function day(page: Page, date: string, events = ''): Locator {
  const name = `^\\w{3}, ${date.replace('Sep', 'Sept?')}${events}$`;
  return page.getByRole('grid').getByRole('button', { name: new RegExp(name, 'u') });
}

/** The chosen day's part of the page. */
function agenda(page: Page, date: string): Locator {
  return page.getByRole('region', { name: new RegExp(`, ${date.replace('Sep', 'Sept?')}$`, 'u') });
}

async function expectAccessible(page: Page): Promise<void> {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    expect(await seriousAxeIssues(page), colorScheme).toEqual([]);
  }
}

test.describe('8.5 the calendar', { tag: '@smoke' }, () => {
  test('CAL-F-001 A11Y-N-001 a student reads the college’s month, by press and by key, and goes from a day to Classes', async ({
    page,
  }, testInfo) => {
    test.slow();
    await page.clock.install({ time: TEST_MORNING });
    await signInOnboarded(page, studentFor('calendar', testInfo.project.name));
    await page.goto('/app/calendar');
    await expect(page.getByRole('grid', { name: 'September 2026' })).toBeVisible();
    await expect(agenda(page, '15 Sep')).toContainText('No events');
    await expectAccessible(page);

    await day(page, '16 Sep', ': 1st Assessment \\(Exam\\)').click();
    const exam = agenda(page, '16 Sep').getByRole('listitem');
    await expect(exam).toContainText('1st Assessment');
    await expect(exam).toContainText('From your college');
    await expect(exam).toContainText(/Wed, 16 Sept? to Fri, 18 Sept?/u);
    // The college's can't be changed, and a day to come can't be marked.
    await expect(exam.getByRole('button')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Mark attendance' })).toHaveCount(0);

    // The month is one stop for Tab; its arrows go on into the next one, and Enter chooses.
    await day(page, '16 Sep', '.*').press('ArrowDown');
    await expect(day(page, '23 Sep')).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(day(page, '30 Sep')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('grid', { name: 'October 2026' })).toBeVisible();
    await expect(day(page, '1 Oct', ': Last date for II CCM \\(Deadline\\)')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(day(page, '2 Oct', ': Gandhi Jayanti \\(Holiday\\)')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(agenda(page, '2 Oct')).toContainText('Gandhi Jayanti');
    await expect(page).toHaveURL('/app/calendar?date=2026-10-02');
    expect(await tabOrder(page, 2)).toEqual(['Add your classes', 'Add event']);

    // Back in September, on a day that can be marked.
    await page.getByRole('button', { name: 'Previous month' }).click();
    await expect(agenda(page, '2 Oct')).toBeVisible();
    await day(page, '14 Sep', ': Ganesh Chaturthi \\(Holiday\\)').click();
    await agenda(page, '14 Sep').getByRole('link', { name: 'Mark attendance' }).click();
    await expect(page).toHaveURL('/app/classes?date=2026-09-14');
    await expect(page.getByRole('radio', { name: /^Mon, 14 Sept?/u })).toBeChecked();
    await expect(card(page, 'DSA')).toBeVisible();
    await page.goBack();
    await expect(agenda(page, '14 Sep')).toBeVisible();
    await page.getByRole('button', { name: 'Today' }).click();
    await expect(agenda(page, '15 Sep')).toBeVisible();
    await expect(page).toHaveURL('/app/calendar');
  });

  test('CAL-F-002 CAL-411 A11Y-N-001 a student adds an exam over the end of a month, changes it, deletes it and takes that back', async ({
    page,
  }, testInfo) => {
    test.slow();
    await page.clock.install({ time: TEST_MORNING });
    await signInOnboarded(page, studentFor('calendar', testInfo.project.name));
    await page.goto('/app/calendar');
    await appSettled(page);

    await page.getByRole('button', { name: 'Add event' }).click();
    const sheet = page.getByRole('dialog');
    await expect(sheet).toHaveAccessibleName('New event');
    await expect(sheet.getByLabel('First day')).toHaveValue('2026-09-15');
    await sheet.getByLabel('Title').fill('Lab viva');
    await sheet.getByLabel('First day').fill('2026-09-30');
    // The last day comes along, until it is chosen too.
    await expect(sheet.getByLabel('Last day')).toHaveValue('2026-09-30');
    await sheet.getByLabel('Last day').fill('2026-09-29');
    await sheet.getByLabel('Note (optional)').fill('Room 204\nBring the record book');
    await sheet.getByRole('button', { name: 'Save' }).click();
    await expect(sheet.getByLabel('Last day')).toBeFocused();
    await expect(
      sheet.getByText('End date must be on or after the start date. (CAL-411)'),
    ).toBeVisible();
    await expectAccessible(page);
    await sheet.getByLabel('Last day').fill('2026-10-01');
    await sheet.getByRole('button', { name: 'Save' }).click();

    // The page goes to its first day.
    await expect(sheet).toHaveCount(0);
    const first = agenda(page, '30 Sep');
    await expect(first).toContainText('Lab viva');
    await expect(first).toContainText('Added by you');
    await expect(first).toContainText(/Wed, 30 Sept? to Thu, 1 Oct/u);
    await expect(first).toContainText('Bring the record book');
    await expect(page.getByRole('button', { name: 'Add event' })).toBeFocused();
    await expect(day(page, '30 Sep', ': Lab viva \\(Exam\\)')).toBeVisible();
    await page.getByRole('button', { name: 'Next month' }).click();
    await expect(day(page, '1 Oct', ': Lab viva \\(Exam\\), .*')).toBeVisible();
    await expect(syncStatus(page)).toHaveText('Saved', { timeout: 15_000 });
    await page.reload();

    const edit = page.getByRole('button', { name: 'Edit Lab viva' });
    await edit.click();
    await expect(sheet).toHaveAccessibleName('Edit event');
    await sheet.getByLabel('Kind').selectOption('Holiday');
    await expect(sheet.getByText('Your classes on these days are called off.')).toBeVisible();
    await sheet.getByLabel('Last day').fill('2026-09-30');
    await sheet.getByRole('button', { name: 'Save' }).click();
    await expect(sheet).toHaveCount(0);
    await expect(edit).toBeFocused();
    await expect(day(page, '30 Sep', ': Lab viva \\(Holiday\\)')).toBeVisible();
    await expect(first).not.toContainText('1 Oct');
    await expectAccessible(page);

    await edit.click();
    await sheet.getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByText('Lab viva deleted')).toBeVisible();
    await expect(first).toContainText('No events');
    await expect(page.getByRole('button', { name: 'Add event' })).toBeFocused();
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(day(page, '30 Sep', ': Lab viva \\(Holiday\\)')).toBeVisible();
    await edit.click();
    await sheet.getByRole('button', { name: 'Delete' }).click();
    // Running the test again finds the student as this run did.
    await expect(day(page, '30 Sep')).toBeVisible();
    await expect(syncStatus(page)).toHaveText('Saved', { timeout: 15_000 });
  });
});
