import { expect, test, type Page } from '@playwright/test';
import { box, open, PHONE } from './story';

// Toasts that share a slot (9.6), as marking uses them (8.4): one at a time, each for 5 seconds.
// And the one that stays, as "A new version is ready" does (4.8).

/** The story, where time passes only when the test says so. */
async function openPaused(page: Page, story = 'components-toast--one-slot') {
  await page.clock.install();
  await open(page, story);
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

test('9.6 9.9 a toast with a closing button stays until one of its buttons is pressed', async ({
  page,
}) => {
  await page.setViewportSize(PHONE);
  await page.clock.install();
  await open(page, 'components-toast--shown-until-closed');
  const toast = page.locator('[data-sonner-toast]');
  await expect(toast).toHaveText('A new version is readyReload');
  for (const name of ['Close', 'Reload']) {
    await page.clock.runFor(60_000);
    await expect(toast).toHaveAttribute('data-removed', 'false');
    await toast.getByRole('button', { name }).click();
    await page.clock.runFor(1_000);
    await expect(toast).toHaveCount(0);
    await page.getByRole('button', { name: 'Show toast' }).click();
    await expect(toast).toBeVisible();
  }

  // On one line, the closing button last, each 44 px to press and clear of the other.
  const [whole, action, close] = [
    await box(page, '.ui-toast'),
    await box(page, '.ui-toast__action'),
    await box(page, '.ui-toast__close'),
  ];
  expect([whole.height, action.height, close.height, close.width]).toEqual([52, 44, 44, 44]);
  expect(whole.x + whole.width - (close.x + close.width)).toBe(8);
  expect(close.x - (action.x + action.width)).toBe(4);
  const buttons = toast.getByRole('button');
  await buttons.first().focus();
  await page.keyboard.press('Tab');
  await expect(toast.getByRole('button', { name: 'Close' })).toBeFocused();
  await expect(buttons.last()).toHaveCSS('outline', /3px/u);
});

test('9.6 a toast that stays waits while a later one shows, and one from before keeps its button', async ({
  page,
}) => {
  await page.setViewportSize(PHONE);
  const { toasts, press } = await openPaused(page, 'components-toast--shown-beside-one-that-stays');
  const stays = toasts.filter({ hasText: 'A new version is ready' });
  const passing = toasts.filter({ hasText: 'Undo' });
  await page.clock.runFor(6_000);
  await expect(toasts).toHaveText(['A new version is ready']);
  const place = await stays.boundingBox();

  // Together they cover no more of the page than one does.
  await press('Show toast');
  expect(await passing.boundingBox()).toEqual(place);
  await expect(stays).toBeHidden();
  await press('Undo');
  await page.clock.runFor(1_000);
  await expect(stays).toBeVisible();
  expect(await stays.boundingBox()).toEqual(place);

  await press('Close');
  await page.clock.runFor(1_000);
  await expect(toasts).toHaveCount(0);
  await press('Show toast');
  const [below, above] = [await stays.boundingBox(), await passing.boundingBox()];
  if (below === null || above === null) throw new Error('One of them is hidden');
  expect(below).toEqual(place);
  expect(below.y - (above.y + above.height)).toBe(8);
  // What the page has between them, or right above them, can be pressed.
  const onToast = await page.evaluate(
    (points) =>
      points.map(
        ([x, y]) => document.elementFromPoint(x, y)?.closest('.ui-toast') instanceof Element,
      ),
    [
      [below.x + 40, below.y - 4],
      [above.x + 40, above.y - 4],
    ] as const,
  );
  expect(onToast).toEqual([false, false]);
  await press('Undo');
  await page.clock.runFor(1_000);
  await expect(toasts).toHaveText(['A new version is ready']);
});
