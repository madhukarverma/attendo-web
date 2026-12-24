import { expect, test, type Page } from '@playwright/test';
import { open } from './story';

// Toasts that share a slot (9.6), as marking uses them (8.4): one at a time, each for 5 seconds.

/** The story, where time passes only when the test says so. */
async function openPaused(page: Page) {
  await page.clock.install();
  await open(page, 'components-toast--one-slot');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1_000));
  const click = (name: string) => page.getByRole('button', { name }).click();
  return {
    toasts: page.locator('[data-sonner-toast]'),
    click,
    press: async (name: string) => {
      await click(name);
      await page.clock.runFor(100);
    },
  };
}

test('9.6 a toast takes the place of its slot’s last one, for 5 seconds of its own', async ({
  page,
}) => {
  const { toasts, press } = await openPaused(page);
  await press('Mark');
  await expect(toasts).toHaveText(['Marked 1']);
  await page.clock.runFor(4_000);
  await press('Mark');
  await expect(toasts).toHaveText(['Marked 2']);
  // By now the first one's time is long up.
  await page.clock.runFor(4_500);
  await expect(toasts).toHaveText(['Marked 2']);
  await expect(toasts).toHaveAttribute('data-removed', 'false');

  // One that comes while the last is on its way out isn't lost with it.
  await page.clock.runFor(500);
  await expect(toasts).toHaveAttribute('data-removed', 'true');
  await press('Mark');
  await page.clock.runFor(1_000);
  await expect(toasts).toHaveText(['Marked 3']);

  await press('Leave');
  await page.clock.runFor(1_000);
  await expect(toasts).toHaveCount(0);
});

test('9.6 time that the mouse took from a toast isn’t taken from the slot’s next one', async ({
  page,
}) => {
  const { toasts, press } = await openPaused(page);
  await press('Mark');
  await page.clock.runFor(4_000);
  // Sonner stops the time while the mouse is there, with 1 second left.
  await toasts.hover();
  await page.clock.runFor(10_000);
  await expect(toasts).toHaveText(['Marked 1']);
  for (const text of ['Marked 2', 'Marked 3']) {
    await press('Mark');
    await expect(toasts).toHaveText([text]);
    await page.clock.runFor(4_000);
    await expect(toasts).toHaveAttribute('data-removed', 'false');
    await toasts.hover();
    await page.clock.runFor(100);
  }
  await page.mouse.move(0, 400);
  await page.clock.runFor(1_500);
  await expect(toasts).toHaveCount(0);
});

test('9.6 a toast that comes while the last one goes is still its slot’s', async ({ page }) => {
  const { toasts, click, press } = await openPaused(page);
  await press('Mark');
  // As after "Undo": sonner says that a toast has gone only some frames later.
  await click('Leave');
  await press('Mark');
  await page.clock.runFor(1_000);
  await expect(toasts).toHaveText(['Marked 2']);
  await press('Mark');
  await expect(toasts).toHaveText(['Marked 3']);
  await press('Leave');
  await page.clock.runFor(1_000);
  await expect(toasts).toHaveCount(0);
});
