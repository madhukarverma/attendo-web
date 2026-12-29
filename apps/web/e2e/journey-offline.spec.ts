import { expect, test, type Page } from '@playwright/test';
import { opensOffline, syncStatus, watchOffline } from './device';
import { card, mark, signIn, signInOnboarded, studentFor, TEST_MORNING } from './journeys';
import { appSettled } from './page-checks';

// Journey 4 (14.2) and 8.4's second acceptance test, for a seeded student with two devices: what is
// marked on one without a connection outlasts a reload and, once the connection is back, is on the
// other within a minute, from the server. offline.spec.ts has the rest of the offline app (4.8).

test.use({ serviceWorkers: 'allow' });

/** The classes this student marks, how, and what a subject then says that it didn't before. */
const MARKED = [
  { subject: 'DSA', as: 'Present', says: '100%' },
  { subject: 'Maths', as: 'Absent', says: 'Below 75%' },
  { subject: 'OS', as: 'No class', says: null },
] as const;

/** The subjects marked on the day that Classes shows, and nothing else. */
async function expectMarks(page: Page, marks: readonly (typeof MARKED)[number][]): Promise<void> {
  for (const { subject, as, says } of marks) {
    await expect(mark(page, subject, as)).toHaveAttribute('aria-pressed', 'true');
    if (says !== null) await expect(card(page, subject)).toContainText(says);
  }
  const pressed = page.getByRole('listitem').getByRole('button', { pressed: true });
  await expect(pressed).toHaveCount(marks.length);
}

test.describe('8.4 marking without a connection', { tag: '@smoke' }, () => {
  test('14.2-4 4.4.10 marks outlast a reload, and are on another device within a minute of the connection’s return', async ({
    page,
    context,
    browser,
  }, testInfo) => {
    test.slow();
    const student = studentFor('marking offline', testInfo.project.name);
    await page.clock.install({ time: TEST_MORNING });
    await signInOnboarded(page, student);
    await opensOffline(page);

    // The other device lies there with Classes open.
    const other = await browser.newContext();
    const phone = await other.newPage();
    await phone.clock.install({ time: TEST_MORNING });
    await signIn(phone, student);
    await phone.goto('/app/classes');
    await appSettled(phone);
    await expectMarks(phone, []);

    const problems = watchOffline(page);
    await context.setOffline(true);
    await page.goto('/app/classes');
    for (const { subject, as } of MARKED) {
      await mark(page, subject, as).click();
      // It's on the device then. And a message that came up under the next press would take it.
      await expect(page.getByText(new RegExp(`^Marked .*${subject}`, 'u'))).toBeVisible();
    }
    await expect(syncStatus(page)).toHaveText('Offline, changes saved on this device');
    await page.reload();
    await expectMarks(page, MARKED);
    await expect(syncStatus(page)).toHaveText('Offline, changes saved on this device');
    await expectMarks(phone, []);

    const back = Date.now();
    await context.setOffline(false);
    await expect(syncStatus(page)).toHaveText('Saved');
    // The other device asks the server by itself once a minute (4.4.7): the rest of this one.
    await phone.clock.fastForward(60_000 - (Date.now() - back));
    await expectMarks(phone, MARKED);
    expect(problems()).toEqual([]);
    await other.close();
  });
});
