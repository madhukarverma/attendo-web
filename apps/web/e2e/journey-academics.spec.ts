import { expect, test, type Page } from '@playwright/test';
import { chooseSemesterOne, finishOnboarding, signIn, studentFor } from './journeys';

// Settings › Academics for a seeded student (ONB-F-006; Stage 1 TG15, carried from TG12), against
// the local Supabase (14.1): onboard into Semester I, change to Semester II, take its subjects,
// then add, edit and archive one. Once the sync chip says all is saved (4.4.8), a new browser,
// whose device database is empty, signs in as the same student and finds every change: it came
// back from the server.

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
    const student = studentFor('academics', testInfo.project.name);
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
    // As pasted from a PDF: a NUL that no one sees, and that the server can't keep.
    const pasted = 'Research\u0000 Methods';
    await page.getByRole('textbox', { name: 'Subject name' }).fill(pasted);
    await expect(page.getByRole('textbox', { name: 'Subject name' })).toHaveValue(pasted);
    await page.getByRole('textbox', { name: 'Code (optional)' }).fill('RM01');
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: 'Edit Research Methods' }).click();
    // The sheet with the same fields can still be on its way out.
    const edit = page.getByRole('form', { name: 'Edit subject' });
    await edit.getByRole('textbox', { name: 'Subject name' }).fill('Research Methodology');
    await edit.getByRole('textbox', { name: 'Target (%)' }).fill('85');
    await edit.getByRole('textbox', { name: 'Lecture hours (optional)' }).fill('45');
    await edit.getByRole('textbox', { name: 'Credits (optional)' }).fill('2.5');
    await edit.getByRole('radio', { name: 'Violet' }).check();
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
    await again.getByRole('button', { name: 'Edit Research Methodology' }).click();
    await expect(again.getByRole('textbox', { name: 'Target (%)' })).toHaveValue('85');
    await expect(again.getByRole('textbox', { name: 'Lecture hours (optional)' })).toHaveValue(
      '45',
    );
    await expect(again.getByRole('textbox', { name: 'Credits (optional)' })).toHaveValue('2.5');
    await expect(again.getByRole('radio', { name: 'Violet' })).toBeChecked();
    await fresh.close();
  });
});
