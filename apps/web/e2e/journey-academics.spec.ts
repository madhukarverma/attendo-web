import { expect, test, type Page } from '@playwright/test';
import { chooseSemesterOne, finishOnboarding, signIn } from './journeys';

// Settings › Academics for a seeded student (ONB-F-006; Stage 1 TG15, carried from TG12), against
// the local Supabase (14.1): onboard into Semester I, change to Semester II, take its subjects,
// then add, edit and archive one. Once the sync chip says all is saved (4.4.8), a new browser,
// whose device database is empty, signs in as the same student and finds every change: it came
// back from the server. Each browser project has its own student, so the four in the nightly run
// never share one.

const STUDENTS: Partial<Record<string, string>> = {
  chromium: 'student1@example.com',
  webkit: 'student3@example.com',
  'pixel-7': 'student4@example.com',
  'iphone-14': 'student5@example.com',
};

function studentFor(project: string): string {
  const student = STUDENTS[project];
  if (student === undefined) throw new Error(`No seeded student for the ${project} project.`);
  return student;
}

async function openAcademics(page: Page) {
  await page.goto('/app/settings/academics');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Academics');
}

test.describe('ONB-F-006 Settings › Academics for a seeded student', { tag: '@smoke' }, () => {
  test('ONB-F-006 a semester change and the subjects added, edited and archived reach the server', async ({
    page,
    browser,
  }, testInfo) => {
    test.slow();
    const student = studentFor(testInfo.project.name);
    await signIn(page, student);
    await expect(page).toHaveURL('/onboarding');
    await chooseSemesterOne(page);
    await finishOnboarding(page);

    await openAcademics(page);
    const context = page.getByRole('region', { name: 'College and semester' });
    await expect(context).toContainText('July 2026 session');
    await page.getByRole('button', { name: 'Change programme or semester' }).click();
    await expect(page.getByRole('heading', { name: 'Your programme and semester' })).toBeFocused();
    await page.getByRole('radio', { name: /^Semester II/u }).check();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(context).toContainText('January 2027 session');

    // Semester II has no subjects yet, so its choices are offered.
    await expect(page.getByRole('heading', { name: 'Your subjects' })).toBeVisible();
    await page.getByRole('button', { name: 'Save subjects' }).click();
    await expect(page.getByRole('heading', { name: 'Subjects', exact: true })).toBeFocused();

    await page.getByRole('button', { name: 'Add a subject' }).click();
    await page.getByRole('textbox', { name: 'Subject name' }).fill('Research Methods');
    await page.getByRole('textbox', { name: 'Code (optional)' }).fill('RM01');
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: 'Edit Research Methods' }).click();
    await page.getByRole('textbox', { name: 'Subject name' }).fill('Research Methodology');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Edit Research Methodology' })).toBeFocused();
    await page.getByRole('button', { name: 'Archive Computer Networks Lab' }).click();
    await expect(
      page
        .getByRole('region', { name: 'Archived' })
        .getByRole('button', { name: 'Restore Computer Networks Lab' }),
    ).toBeFocused();
    // The push waits 2 seconds after the last change; "Saved" means nothing is left to send.
    await expect(page.getByRole('status', { name: 'Sync status' })).toHaveText('Saved', {
      timeout: 15_000,
    });

    const fresh = await browser.newContext();
    const again = await fresh.newPage();
    await signIn(again, student);
    await openAcademics(again);
    await expect(again.getByRole('region', { name: 'College and semester' })).toContainText(
      'January 2027 session',
    );
    await expect(again.getByRole('button', { name: 'Edit Research Methodology' })).toBeVisible();
    await expect(again.getByText('RM01')).toBeVisible();
    await expect(
      again.getByRole('button', { name: 'Edit Computer Networks', exact: true }),
    ).toBeVisible();
    await expect(
      again
        .getByRole('region', { name: 'Archived' })
        .getByRole('button', { name: 'Restore Computer Networks Lab' }),
    ).toBeVisible();
    await expect(again.getByRole('heading', { name: 'Your subjects' })).toHaveCount(0);
    await fresh.close();
  });
});
