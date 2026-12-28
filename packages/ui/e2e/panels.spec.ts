import { expect, test, type Page } from '@playwright/test';
import { atRest, box, finger, frames, open, openStepped, PHONE, startedBy } from './story';

// The panels that lie over the page, the sheet and the menu (9.6): their sizes, how they come and
// go (9.8), and how a finger, a mouse and the keyboard work them.

const sheet = (page: Page) => page.locator('.ui-sheet');
const menu = (page: Page) => page.getByRole('menu', { name: 'Your account' });
const addSubject = (page: Page) => page.getByRole('button', { name: 'Add subject' });
const account = (page: Page) => page.getByRole('button', { name: 'Your account' });

const cursor = (page: Page, selector: string) =>
  page.locator(selector).evaluate((element) => getComputedStyle(element).cursor);

/** Gives the panels a minute to come and to go, so a slow computer can't miss them on their way. */
const slowly = (page: Page) =>
  page.addStyleTag({
    content: `.ui-motion-root {
      --motion-enter-duration: 60s !important;
      --motion-exit-duration: 60s !important;
    }`,
  });

/** Holds a panel's running transitions still at a moment of theirs, in ms. */
function holdAt(page: Page, selector: string, moment: number) {
  return page.locator(selector).evaluate((element, time) => {
    const running = element.getAnimations();
    for (const animation of running) {
      animation.pause();
      animation.currentTime = time;
    }
    return running.length;
  }, moment);
}

test.describe('9.6 the sheet', () => {
  const corners = (page: Page) =>
    sheet(page).evaluate((element) => getComputedStyle(element).borderRadius);

  test('on a phone it lies at the foot, with its handle', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await open(page, 'components-sheet--open');
    const { x, y, width, height } = await box(page, '.ui-sheet');
    expect({ x, width, foot: y + height }).toEqual({
      x: 0,
      width: PHONE.width,
      foot: PHONE.height,
    });
    expect(await corners(page)).toBe('32px 32px 0px 0px');
    expect(await box(page, '.ui-sheet__handle')).toMatchObject({ width: 48, height: 4 });
    expect(await box(page, '.ui-sheet__close')).toMatchObject({ width: 44, height: 44 });
    // On a layer of its own, or the browser paints it again on every frame of a pull (13.4).
    expect(await sheet(page).evaluate((element) => getComputedStyle(element).willChange)).toBe(
      'transform',
    );
    // A finger on its top part is never the browser's, for a scroll of its own.
    expect(
      await page
        .locator('.ui-sheet__top')
        .evaluate((element) => getComputedStyle(element).touchAction),
    ).toBe('none');
  });

  test('9.9 from 640 px it is a dialog in the middle, with no handle', async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 800 });
    await open(page, 'components-sheet--open');
    const { x, y, width, height } = await box(page, '.ui-sheet');
    expect({ x, width }).toEqual({ x: 80, width: 480 });
    expect(Math.abs(y - (800 - y - height))).toBeLessThanOrEqual(1);
    expect(await corners(page)).toBe('24px');
    await expect(page.locator('.ui-sheet__handle')).toBeHidden();
    // Its title is no more than that.
    const title = await box(page, '.ui-sheet__title');
    await page.mouse.move(title.x + 10, title.y + 10);
    await page.mouse.down();
    expect(await cursor(page, '.ui-sheet__top')).toBe('auto');
    await page.mouse.up();
  });

  test('longer than the screen, its top part stays and the rest scrolls', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page, 'components-sheet--long');
    // A strip of the page stays in sight above it, to press.
    expect((await box(page, '.ui-sheet')).y).toBe(48);
    const title = await box(page, '.ui-sheet__title');
    const save = page.getByRole('button', { name: 'Save' });
    await expect(save).not.toBeInViewport();
    await page.mouse.move(160, 400);
    await page.mouse.wheel(0, 2_000);
    await expect(save).toBeInViewport({ ratio: 1 });
    expect(await box(page, '.ui-sheet__title')).toEqual(title);
  });

  test('A11Y-N-001 its foot stays in sight, and never over what has the focus', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page, 'components-sheet--with-foot');
    const save = page.getByRole('button', { name: 'Save' });
    await expect(save).toBeInViewport({ ratio: 1 });
    const { y, height } = await box(page, '.ui-sheet__foot');
    expect(y + height).toBe(568);

    /** Goes through all the fields, and gives the room there was below each, down to the foot. */
    const room = async (key: string) => {
      const rooms: number[] = [];
      for (let field = 0; field < 20; field += 1) {
        await page.keyboard.press(key);
        const field = await box(page, ':focus');
        rooms.push((await box(page, '.ui-sheet__foot')).y - field.y - field.height);
      }
      return Math.min(...rooms);
    };
    await expect(page.getByRole('button', { name: 'Close' })).toBeFocused();
    expect(await room('Tab')).toBeGreaterThanOrEqual(8);

    // A note makes it taller.
    await page.locator('.ui-sheet__foot').evaluate((foot) => {
      foot.prepend(...Array.from({ length: 5 }, () => document.createElement('p')));
      for (const line of foot.querySelectorAll('p')) line.textContent = 'Pick at least one.';
    });
    await page.keyboard.press('Tab');
    await expect(save).toBeFocused();
    expect(await room('Shift+Tab')).toBeGreaterThanOrEqual(8);
  });

  test('A11Y-N-001 at 400% zoom its foot leaves the fields their room, and comes last (WCAG 1.4.10)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 256 });
    await open(page, 'components-sheet--with-foot');
    const save = page.getByRole('button', { name: 'Save' });
    await expect(page.getByRole('textbox').first()).toBeInViewport({ ratio: 1 });
    await expect(save).not.toBeInViewport();
    await save.focus();
    await expect(save).toBeInViewport({ ratio: 1 });
  });

  test('A11Y-N-001 the focus goes into it, stays there and comes back to its button', async ({
    page,
  }) => {
    await open(page, 'components-sheet--on-press');
    const close = page.getByRole('button', { name: 'Close' });
    await addSubject(page).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', { name: 'Add subject' })).toBeVisible();
    await expect(close).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByRole('button', { name: 'Save' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(close).toBeFocused();

    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(sheet(page)).toHaveCount(0);
    await expect(addSubject(page)).toBeFocused();

    await page.keyboard.press('Enter');
    await close.click();
    await expect(sheet(page)).toHaveCount(0);
    await expect(addSubject(page)).toBeFocused();
    await expect(page.getByText('Asked to close: 2')).toBeVisible();
  });

  test('MOT-U-001 it comes and goes on the registry timing', async ({ page }) => {
    // On wide screens it grows a little as it fades in...
    await open(page, 'components-sheet--on-press', 'light', 'apple');
    expect(await startedBy(page, 'Add subject', 'body')).toEqual([
      'ui-scrim opacity 200 ms',
      'ui-sheet opacity 200 ms',
      'ui-sheet scale 0.96 200 ms',
    ]);
    await frames(page);
    // ...and on phones it comes up from below, and goes back there.
    await page.setViewportSize(PHONE);
    await open(page, 'components-sheet--on-press', 'light', 'apple');
    expect(await startedBy(page, 'Add subject', 'body')).toEqual([
      'ui-scrim opacity 200 ms',
      'ui-sheet translate 0px 100% 200 ms',
    ]);
    await atRest(page);
    expect(await startedBy(page, 'Close', 'body')).toEqual([
      'ui-scrim opacity 150 ms',
      'ui-sheet translate none 150 ms',
    ]);
    await expect(sheet(page)).toHaveCount(0);
  });

  test('MOT-U-009 turned round on its way, it goes on from where it is', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await open(page, 'components-sheet--on-press', 'light', 'apple');
    await slowly(page);
    const top = async () => (await box(page, '.ui-sheet')).y;
    await addSubject(page).click();
    expect(await holdAt(page, '.ui-sheet', 12_000)).toBe(1);
    const coming = await top();
    expect(coming).toBeLessThan(PHONE.height);
    await page.keyboard.press('Escape');
    expect(await holdAt(page, '.ui-sheet', 0)).toBe(1);
    expect(await top()).toBe(coming);
    // Leaving, it takes no presses or keys.
    await expect(sheet(page)).toHaveAttribute('inert', '');

    // Asked for again before it has left, it stays.
    expect(await holdAt(page, '.ui-sheet', 9_000)).toBe(1);
    const leaving = await top();
    expect(leaving).toBeGreaterThan(coming);
    await page.locator('#storybook-root button').click();
    await expect(sheet(page)).toHaveAttribute('data-state', 'open');
    await expect(sheet(page)).not.toHaveAttribute('inert');
    expect(await holdAt(page, '.ui-sheet', 0)).toBe(1);
    expect(await top()).toBe(leaving);
    await expect(page.getByText('Asked to close: 1')).toBeAttached();
    // The keyboard finds its way back in.
    await page.keyboard.press('Tab');
    await expect(page.getByRole('dialog').locator(':focus')).toBeVisible();
  });

  test('a press beside it only closes it', async ({ page }) => {
    await open(page, 'components-sheet--on-press');
    await addSubject(page).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    // On the button below: pressed too, it would open the sheet again.
    const { x, y } = await box(page, '#storybook-root button');
    await page.mouse.click(x + 10, y + 10);
    await expect(sheet(page)).toHaveCount(0);
    await frames(page);
    await expect(sheet(page)).toHaveCount(0);
    await expect(page.getByText('Asked to close: 1')).toBeVisible();
  });

  test('a toast over it can be pressed, and leaves the sheet alone', async ({ page }) => {
    await open(page, 'components-sheet--open');
    await page.getByRole('button', { name: 'Save' }).click();
    const undo = page.getByRole('button', { name: 'Undo' });
    await undo.click({ timeout: 2_000 });
    await expect(undo).toHaveCount(0);
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByText('Asked to close: 0')).toBeAttached();
  });

  test.describe('under a finger', () => {
    test.use({ hasTouch: true, viewport: PHONE });

    for (const motion of ['apple', 'none'] as const) {
      /** The sheet, open and at rest, and where its top edge is. */
      const opened = async (page: Page, story: string) => {
        await open(page, story, 'light', motion);
        await atRest(page);
        const { y, height } = await box(page, '.ui-sheet');
        return { rest: y, height, top: async () => (await box(page, '.ui-sheet')).y };
      };

      test(`a pull stays under the finger, and too short a one goes back (${motion})`, async ({
        page,
      }) => {
        const { rest, height, top } = await opened(page, 'components-sheet--open');
        const pull = await finger(page, '.ui-sheet__title');
        await pull.move(10, 20, 30);
        expect(await top()).toBe(rest + 60);
        // Above its place it gives way less and less, and never shows a gap below it.
        await pull.move(-60, -60, -60);
        const above = rest - (await top());
        expect(above).toBeGreaterThan(20);
        expect(above).toBeLessThan(120);
        await pull.move(120, Math.round(height * 0.4));
        await pull.lift(200);
        await expect.poll(top).toBe(rest);
        await expect(page.getByText('Asked to close: 0')).toBeAttached();
      });

      test(`a flick closes it, and so does a pull past its middle (${motion})`, async ({
        page,
      }) => {
        const { height } = await opened(page, 'components-sheet--open');
        const flick = await finger(page, '.ui-sheet__title');
        await flick.move(20, 30, 30);
        await flick.lift();
        await expect(sheet(page)).toHaveCount(0);

        await addSubject(page).tap();
        await expect(page.getByRole('button', { name: 'Close' })).toBeFocused();
        await atRest(page);
        const pull = await finger(page, '.ui-sheet__title');
        await pull.move(Math.round(height * 0.3), Math.round(height * 0.3));
        await pull.lift(200);
        await expect(sheet(page)).toHaveCount(0);
        await expect(page.getByText('Asked to close: 2')).toBeVisible();
        await expect(addSubject(page)).toBeFocused();
      });

      test(`it comes back when the app keeps it open (${motion})`, async ({ page }) => {
        const { rest, top } = await opened(page, 'components-sheet--stays-open');
        const flick = await finger(page, '.ui-sheet__title');
        await flick.move(20, 30, 30);
        await flick.lift();
        await expect(page.getByText('Asked to close: 1')).toBeAttached();
        await expect.poll(top).toBe(rest);
        await expect(page.getByRole('dialog')).toBeVisible();
      });

      test(`a tap beside it only closes it (${motion})`, async ({ page }) => {
        await open(page, 'components-sheet--on-press', 'light', motion);
        const { x, y, width, height } = await box(page, '#storybook-root button');
        await addSubject(page).tap();
        await expect(page.getByRole('dialog')).toBeVisible();
        // On the button below: pressed too, it would open the sheet again.
        await page.touchscreen.tap(x + width / 2, y + height / 2);
        await expect(page.getByText('Asked to close: 1')).toBeAttached();
        await expect(sheet(page)).toHaveCount(0);
        await frames(page);
        await expect(sheet(page)).toHaveCount(0);
      });
    }

    test('only its top part can be pulled, by one finger, and only while it holds on', async ({
      page,
    }) => {
      await open(page, 'components-sheet--open');
      const { y: rest, height } = await box(page, '.ui-sheet');
      const top = async () => (await box(page, '.ui-sheet')).y;
      const inside = await finger(page, '.ui-sheet__body');
      await inside.move(40, 40, 40);
      expect(await top()).toBe(rest);
      await inside.lift();

      // Taken over by the browser half-way down, a pull isn't a wish to close it.
      const taken = await finger(page, '.ui-sheet__title');
      await taken.move(Math.round(height * 0.7));
      await taken.cancel();
      await expect.poll(top).toBe(rest);
      await expect(page.getByText('Asked to close: 0')).toBeAttached();
    });

    /** The sheet, at rest, whose springs stand still until the check asks for a frame. */
    const stepped = async (page: Page, story: string) => {
      const { frame } = await openStepped(page, story);
      const top = async () => (await box(page, '.ui-sheet')).y;
      return { top, rest: await top(), frame };
    };

    test('MOT-U-009 caught on its way back, it follows the finger from there', async ({ page }) => {
      const { top, rest, frame } = await stepped(page, 'components-sheet--open');
      const pull = await finger(page, '.ui-sheet__title', frame);
      await pull.move(40, 40, 40);
      expect(await top()).toBe(rest + 120);
      await page.clock.runFor(200);
      await pull.lift();
      await page.clock.runFor(80);
      const again = await finger(page, '.ui-sheet__title', frame);
      await frame();
      const caught = await top();
      expect(caught).toBeGreaterThan(rest);
      expect(caught).toBeLessThan(rest + 120);
      // Held, it waits for the finger.
      await page.clock.runFor(200);
      expect(await top()).toBe(caught);
      await again.move(15, 15);
      expect(await top()).toBe(caught + 30);
      await page.clock.runFor(200);
      await again.lift();
      await page.clock.resume();
      await expect.poll(top).toBe(rest);
    });

    test('MOT-U-009 let go, it moves on at the speed of the finger', async ({ page }) => {
      const { top, rest, frame } = await stepped(page, 'components-sheet--stays-open');
      const flick = await finger(page, '.ui-sheet__title', frame);
      for (const step of [15, 15, 15]) await flick.move(step);
      expect(await top()).toBe(rest + 45);
      await flick.lift();
      await frame();
      // The app keeps it open, so it slows down, turns round and goes back.
      expect(await top()).toBeGreaterThan(rest + 45);
      await page.clock.resume();
      await expect.poll(top).toBe(rest);
    });

    test('a touch that only stops it on its way back asks for nothing', async ({ page }) => {
      const { top, rest, frame } = await stepped(page, 'components-sheet--stays-open');
      const { height } = await box(page, '.ui-sheet');
      const pull = await finger(page, '.ui-sheet__title', frame);
      await pull.move(Math.round(height * 0.8));
      await page.clock.runFor(200);
      await pull.lift();
      await expect(page.getByText('Asked to close: 1')).toBeAttached();
      await frame();
      const touch = await finger(page, '.ui-sheet__title', frame);
      await frame();
      // Held past its middle, where a pull that far would close it.
      const caught = await top();
      expect(caught).toBeGreaterThan(rest + height / 2);
      await page.clock.runFor(200);
      expect(await top()).toBe(caught);
      await touch.lift();
      await page.clock.resume();
      await expect.poll(top).toBe(rest);
      await expect(page.getByText('Asked to close: 1')).toBeAttached();
    });
  });
});

test.describe('9.6 the menu', () => {
  test('MOT-U-008 it grows from its button, and goes back to it', async ({ page }) => {
    await open(page, 'components-menu--closed', 'light', 'apple');
    expect(await startedBy(page, 'Your account', '.ui-menu')).toEqual([
      'ui-menu opacity 200 ms',
      'ui-menu transform scale(0.9) 200 ms',
    ]);
    await atRest(page);
    const button = await box(page, '#storybook-root button');
    const list = await box(page, '.ui-menu');
    // Under the button, from its corner.
    expect(list.y).toBe(button.y + button.height + 8);
    expect(list.x + list.width).toBe(button.x + button.width);
    expect(await menu(page).evaluate((element) => getComputedStyle(element).transformOrigin)).toBe(
      `${String(list.width)}px 0px`,
    );
    expect(await startedBy(page, 'Sign out', '.ui-menu')).toEqual([
      'ui-menu opacity 150 ms',
      'ui-menu transform none 150 ms',
    ]);
    await expect(page.locator('.ui-menu')).toHaveCount(0);
  });

  test('MOT-U-009 turned round on its way, it goes on from where it is', async ({ page }) => {
    await open(page, 'components-menu--closed', 'light', 'apple');
    await slowly(page);
    const list = page.locator('.ui-menu');
    const look = () =>
      list.evaluate((element) => {
        const { opacity, transform } = getComputedStyle(element);
        return [opacity, ...transform.slice('matrix('.length).split(',')].map(parseFloat);
      });
    const same = (values: number[]) => values.map((value) => expect.closeTo(value, 4));
    await account(page).click();
    expect(await holdAt(page, '.ui-menu', 12_000)).toBe(2);
    const coming = await look();
    expect(coming[0]).toBeLessThan(1);
    await page.keyboard.press('Escape');
    expect(await holdAt(page, '.ui-menu', 0)).toBe(2);
    expect(await look()).toEqual(same(coming));
    // Leaving, it takes no presses or keys.
    await expect(list).toHaveAttribute('inert', '');

    expect(await holdAt(page, '.ui-menu', 9_000)).toBe(2);
    const leaving = await look();
    expect(leaving[0]).toBeLessThan(coming[0] ?? 0);
    await account(page).click();
    await expect(list).toHaveAttribute('data-state', 'open');
    await expect(list).not.toHaveAttribute('inert');
    expect(await holdAt(page, '.ui-menu', 0)).toBe(2);
    expect(await look()).toEqual(same(leaving));
  });

  test('its button closes it, also when a screen reader presses it', async ({ page }) => {
    await open(page, 'components-menu--closed');
    await account(page).click();
    await expect(menu(page)).toBeVisible();
    // It focuses the button first, and presses it through the pane.
    await account(page).focus();
    await frames(page);
    await expect(menu(page)).toBeVisible();
    await account(page).evaluate((button: HTMLElement) => {
      button.click();
    });
    await expect(menu(page)).toHaveCount(0);
    await frames(page);
    await expect(menu(page)).toHaveCount(0);
  });

  test('it leaves as the page scrolls, and the page stays where it was scrolled to', async ({
    page,
  }) => {
    await open(page, 'components-menu--closed');
    await page.addStyleTag({ content: 'body { height: 4000px; }' });
    await account(page).click();
    await expect(menu(page)).toBeVisible();
    await page.mouse.move(100, 200);
    await page.mouse.wheel(0, 900);
    await expect(menu(page)).toHaveCount(0);
    await expect(account(page)).toBeFocused();
    await frames(page);
    expect(await page.evaluate(() => window.scrollY)).toBe(900);
  });

  test('over an open sheet, which switches presses off for the page, a press still closes it', async ({
    page,
  }) => {
    await open(page, 'components-menu--closed');
    await account(page).click();
    await page.addStyleTag({ content: 'body { pointer-events: none; }' });
    await page.mouse.click(20, 300);
    await expect(menu(page)).toHaveCount(0);
  });

  test('SET-F-030 None mode shows and hides both panels at once', async ({ page }) => {
    await open(page, 'components-menu--closed');
    expect(await startedBy(page, 'Your account', 'body')).toEqual([]);
    await expect(menu(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await frames(page);
    expect(await page.locator('.ui-menu').count()).toBe(0);

    await open(page, 'components-sheet--on-press');
    expect(await startedBy(page, 'Add subject', 'body')).toEqual([]);
    await expect(sheet(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await frames(page);
    expect(await sheet(page).count()).toBe(0);
  });

  test('A11Y-N-001 it works from the keyboard', async ({ page }) => {
    await open(page, 'components-menu--closed');
    const item = (name: string) => page.getByRole('menuitem', { name });
    await account(page).focus();
    await page.keyboard.press('Enter');
    await expect(item('Groups')).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(item('Calendar')).toBeFocused();
    await page.keyboard.press('End');
    await expect(item('Sign out')).toBeFocused();
    await page.keyboard.press('s');
    await expect(item('Settings')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu(page)).toHaveCount(0);
    await expect(account(page)).toBeFocused();

    // A link goes to its page, and an action runs once.
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#groups$/);
    await expect(menu(page)).toHaveCount(0);
    await page.keyboard.press('Enter');
    await expect(item('Groups')).toBeFocused();
    await page.keyboard.press('End');
    await expect(item('Sign out')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByText('Signed out, 0 marked')).toBeVisible();
    await expect(account(page)).toBeFocused();
  });

  test('its items are 44 px high', async ({ page }) => {
    await open(page, 'components-menu--closed');
    await account(page).click();
    for (const item of await page.getByRole('menuitem').all()) {
      expect((await item.boundingBox())?.height).toBe(44);
    }
  });

  for (const motion of ['apple', 'none'] as const) {
    test(`a press beside it only closes it, by mouse and by finger (${motion})`, async ({
      browser,
      baseURL,
    }) => {
      const context = await browser.newContext({ baseURL, hasTouch: true, viewport: PHONE });
      const page = await context.newPage();
      await open(page, 'components-menu--closed', 'light', motion);
      const mark = await box(page, 'text=Mark present');
      const beside = [mark.x + mark.width / 2, mark.y + mark.height / 2] as const;

      await account(page).click();
      await expect(menu(page)).toBeVisible();
      await page.mouse.click(...beside);
      await expect(menu(page)).toHaveCount(0);

      // A finger's click comes after it has lifted, however long it stayed down.
      await account(page).tap();
      await frames(page);
      await expect(menu(page)).toBeVisible();
      await page.touchscreen.tap(...beside);
      await expect(menu(page)).toHaveCount(0);

      // Its own button closes it too.
      await account(page).tap();
      await expect(menu(page)).toBeVisible();
      const button = await box(page, '#storybook-root button');
      await page.touchscreen.tap(button.x + 22, button.y + 22);
      await expect(menu(page)).toHaveCount(0);
      await expect(page.getByText('Signed in, 0 marked')).toBeVisible();
      await expect(account(page)).toBeFocused();

      // Closed, it leaves the page alone.
      await page.touchscreen.tap(...beside);
      await expect(page.getByText('Signed in, 1 marked')).toBeVisible();
      await context.close();
    });
  }
});
