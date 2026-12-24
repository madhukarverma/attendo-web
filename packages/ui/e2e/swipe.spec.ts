import { expect, test, type Page } from '@playwright/test';
import {
  atRest,
  finger,
  FRAME,
  frames,
  open,
  openStepped,
  PHONE,
  startedBy,
  type Motion,
} from './story';

// The stack of cards to swipe (8.4): how the one in front goes with a finger or the mouse, flies off
// and comes back (9.8). Here a card is 358 x 232 px, and leaves from a quarter of that on.

const STORY = 'components-swipestack--full';
const FRONT = '.ui-swipe__card--front';
const WIDTH = 358;
const HEIGHT = 232;

const card = (page: Page, name: string) =>
  page.locator('.ui-swipe__card', { has: page.locator('h2', { hasText: name }) });

/** How far a card is from its place, in px, and by how many degrees it is turned. */
const pose = (page: Page, name = 'DSA') =>
  card(page, name).evaluate((element) => {
    const { a, b, e, f } = new DOMMatrix(getComputedStyle(element).transform);
    const round = (value: number) => Math.round(value * 10) / 10 + 0;
    return { x: round(e), y: round(f), degrees: round((Math.atan2(b, a) * 180) / Math.PI) };
  });

const IN_PLACE = { x: 0, y: 0, degrees: 0 };

/** The stamps that show on a card, with their strength. */
const stamps = (page: Page, name = 'DSA') =>
  card(page, name)
    .locator('.ui-swipe__stamp')
    .evaluateAll((all) =>
      all
        .map((stamp) => [stamp.textContent, Number(getComputedStyle(stamp).opacity)] as const)
        .filter(([, strength]) => strength > 0),
    );

const inFront = (page: Page) => page.locator(`${FRONT} h2`);

/** Which card lies over which: DSA, Maths and OS. */
const layers = (page: Page) =>
  page
    .locator('.ui-swipe__card')
    .evaluateAll((all) => all.map((one) => getComputedStyle(one).zIndex));

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

test.describe('ATT-F-020 under a finger', () => {
  test.use({ hasTouch: true, viewport: PHONE });

  for (const motion of ['apple', 'none'] as const satisfies Motion[]) {
    test(`ATT-F-020 it stays right under it, with the stamp of its side (${motion})`, async ({
      page,
    }) => {
      await open(page, STORY, 'light', motion);
      const swipe = await finger(page, FRONT);
      await swipe.move([20, 5], [25, 5]);
      expect(await pose(page)).toMatchObject({ x: 45, y: 10 });
      const [[text, strength] = [], ...others] = await stamps(page);
      expect([text, others]).toEqual(['PRESENT', []]);
      expect(strength).toBeCloseTo((4 * 45) / WIDTH, 2);
      await swipe.move([-140, 0]);
      expect(await pose(page)).toMatchObject({ x: -95, y: 10 });
      expect(await stamps(page)).toEqual([['ABSENT', 1]]);
      await swipe.move([95, 60]);
      expect(await stamps(page)).toEqual([['NO CLASS', 1]]);
      await swipe.move([0, -140]);
      expect(await stamps(page)).toEqual([['PRESENT ×2', 1]]);

      // Not far enough from its place, it goes back there.
      await swipe.move([10, 50]);
      await swipe.lift(200);
      await expect.poll(() => stamps(page)).toEqual([]);
      expect(await pose(page)).toEqual(IN_PLACE);
      await expect(page.getByText('Swiped by hand: 0')).toBeVisible();
    });

    test(`ATT-F-020 far enough, or flicked, it goes and the next one comes (${motion})`, async ({
      page,
    }) => {
      await open(page, STORY, 'light', motion);
      const drag = await finger(page, FRONT);
      await drag.move([50, 0], [50, 0]);
      await drag.lift(200);
      await expect(inFront(page)).toHaveText('Maths');
      await expect(card(page, 'DSA')).toBeHidden();
      await atRest(page);
      const flick = await finger(page, FRONT);
      await flick.move([0, -15], [0, -15], [0, -15]);
      await flick.lift();
      await expect(inFront(page)).toHaveText('OS');
      await atRest(page);
      const last = await finger(page, FRONT);
      await last.move([-60, 0], [-60, 0]);
      await last.lift();
      await expect(page.getByText('All caught up!')).toBeVisible();
      await expect(inFront(page)).toHaveCount(0);
      await expect(page.getByText('Swiped by hand: 3')).toBeVisible();
    });

    test(`it comes back when the app keeps it (${motion})`, async ({ page }) => {
      await open(page, 'components-swipestack--stays-put', 'light', motion);
      const flick = await finger(page, FRONT);
      await flick.move([30, 0], [30, 0], [30, 0]);
      await flick.lift();
      await expect(page.getByText('Swiped by hand: 1')).toBeVisible();
      await expect.poll(() => pose(page)).toEqual(IN_PLACE);
      await expect(inFront(page)).toHaveText('DSA');
    });
  }

  test('MOT-U-003 MOT-U-004 it leans back 2° at first, then turns by up to 14°', async ({
    page,
  }) => {
    await open(page, STORY, 'light', 'apple');
    const swipe = await finger(page, FRONT);
    const turn = async (across: number) => {
      await swipe.move([across, 0]);
      return (await pose(page)).degrees;
    };
    expect(await turn(4)).toBe(-1.7);
    expect(await turn(4)).toBe(0.6);
    expect(await turn(WIDTH / 4 - 8)).toBe(7);
    expect(await turn(WIDTH / 4)).toBe(14);
    expect(await turn(20)).toBe(14);
    // Its first 8 px are behind it: on its way back it doesn't lean again.
    expect(await turn(4 - WIDTH / 2 - 20)).toBe(0.3);
    expect(await turn(-8)).toBe(-0.3);
  });

  test('SET-F-030 in None mode it doesn’t turn, spring or fly', async ({ page }) => {
    await open(page, STORY, 'light', 'none');
    const swipe = await finger(page, FRONT);
    await swipe.move([4, 0]);
    expect(await pose(page)).toEqual({ x: 4, y: 0, degrees: 0 });
    await swipe.move([116, 0]);
    expect(await pose(page)).toEqual({ x: 120, y: 0, degrees: 0 });
    await swipe.lift(200);
    const places = await page.evaluate(async () => {
      await new Promise(requestAnimationFrame);
      const [gone, next] = document.querySelectorAll<HTMLElement>('.ui-swipe__card');
      if (!gone || !next) throw new Error('No cards');
      const { visibility } = getComputedStyle(gone);
      const { scale, translate } = getComputedStyle(next);
      return { visibility, scale, translate, moving: document.getAnimations().length };
    });
    expect(places).toEqual({ visibility: 'hidden', scale: 'none', translate: 'none', moving: 0 });
  });

  test('MOT-U-001 MOT-U-003 it flies off along an arc, on in the finger’s own way at first', async ({
    page,
  }) => {
    const { frame } = await openStepped(page, STORY);
    const flick = await finger(page, FRONT, frame);
    for (let step = 0; step < 4; step += 1) await flick.move([15, -5]);
    expect(await pose(page)).toMatchObject({ x: 60, y: -20 });
    await flick.lift();
    const path = [await pose(page)];
    while (path.length < 40 && (path.at(-1)?.x ?? 0) < 1.19 * WIDTH) {
      await frame();
      path.push(await pose(page));
    }
    // Always on to the side, with no jump, and out of sight within 300 ms (MOT-U-001).
    const across = path.map(({ x }) => x);
    expect(across).toEqual([...across].sort((a, b) => a - b));
    expect(across.findIndex((x) => x > WIDTH) * FRAME).toBeLessThanOrEqual(300);
    // First further up, as the finger went, then over and down to its end.
    const heights = path.map(({ y }) => y);
    const top = heights.indexOf(Math.min(...heights));
    expect(top).toBeGreaterThan(1);
    expect(heights.slice(0, top + 1)).toEqual(heights.slice(0, top + 1).sort((a, b) => b - a));
    expect(heights.slice(top)).toEqual(heights.slice(top).sort((a, b) => a - b));
    expect(heights.at(-1)).toBeGreaterThan(0.18 * HEIGHT);
  });

  test('MOT-U-009 let go, it moves on at the speed of the finger', async ({ page }) => {
    const { frame } = await openStepped(page, 'components-swipestack--stays-put');
    const flick = await finger(page, FRONT, frame);
    for (let step = 0; step < 4; step += 1) await flick.move([15, -5]);
    await flick.lift();
    await expect(page.getByText('Swiped by hand: 1')).toBeVisible();
    await frame();
    // The app keeps it, so it slows down, turns round and goes back.
    const { x, y } = await pose(page);
    expect(x).toBeGreaterThan(60);
    expect(y).toBeLessThan(-20);
    await page.clock.resume();
    await expect.poll(() => pose(page)).toEqual(IN_PLACE);
  });

  test('MOT-U-009 caught on its way back, it follows the finger from there', async ({ page }) => {
    const { frame } = await openStepped(page, STORY);
    const swipe = await finger(page, FRONT, frame);
    await swipe.move([40, 0], [40, 0]);
    await page.clock.runFor(200);
    await swipe.lift();
    await page.clock.runFor(80);
    const again = await finger(page, FRONT, frame);
    await frame();
    const caught = await pose(page);
    expect(caught.x).toBeGreaterThan(0);
    expect(caught.x).toBeLessThan(80);
    // Held, it waits for the finger.
    await page.clock.runFor(200);
    expect(await pose(page)).toEqual(caught);
    await again.move([10, 0], [10, 5]);
    expect((await pose(page)).x).toBeCloseTo(caught.x + 20, 0);
    expect((await pose(page)).y).toBeCloseTo(5, 0);
    await page.clock.runFor(200);
    await again.lift();
    await page.clock.resume();
    await expect.poll(() => pose(page)).toEqual(IN_PLACE);
  });

  test('a touch that only stops it on its way back asks for nothing', async ({ page }) => {
    const { frame } = await openStepped(page, 'components-swipestack--stays-put');
    const swipe = await finger(page, FRONT, frame);
    await swipe.move([100, 0], [40, 0]);
    await page.clock.runFor(200);
    await swipe.lift();
    await expect(page.getByText('Swiped by hand: 1')).toBeVisible();
    await frame();
    const touch = await finger(page, FRONT, frame);
    await frame();
    // Held where a drag that far would send it off.
    expect((await pose(page)).x).toBeGreaterThan(WIDTH / 4);
    await page.clock.runFor(200);
    await touch.lift();
    await page.clock.resume();
    await expect.poll(() => pose(page)).toEqual(IN_PLACE);
    await expect(page.getByText('Swiped by hand: 1')).toBeVisible();
  });

  test('ATT-F-012 a card that can’t be marked stays, and leaves the finger to the browser', async ({
    page,
  }) => {
    await open(page, 'components-swipestack--read-only', 'light', 'apple');
    const swipe = await finger(page, FRONT);
    await swipe.move([50, 0], [50, 0]);
    expect(await pose(page)).toEqual(IN_PLACE);
    await swipe.lift();
    const { cursor, touchAction } = await page.locator(FRONT).evaluate(getStyles);
    expect({ cursor, touchAction }).toEqual({ cursor: 'auto', touchAction: 'auto' });
  });
});

const getStyles = (element: Element) => {
  const { cursor, touchAction, willChange } = getComputedStyle(element);
  return { cursor, touchAction, willChange };
};

test.describe('ATT-F-020 without a finger', () => {
  test('ATT-F-020 the mouse swipes too, with its main button', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await open(page, STORY, 'light', 'apple');
    // No scroll of the browser's own gets in the way, and the card has a layer to itself (13.4).
    expect(await page.locator(FRONT).evaluate(getStyles)).toEqual({
      cursor: 'grab',
      touchAction: 'pinch-zoom',
      willChange: 'transform',
    });
    await page.mouse.move(200, 100);
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(320, 100);
    await page.mouse.up({ button: 'right' });
    expect(await pose(page)).toEqual(IN_PLACE);
    await page.mouse.move(200, 100);
    await page.mouse.down();
    expect((await page.locator(FRONT).evaluate(getStyles)).cursor).toBe('grabbing');
    // Its text isn't selected on the way.
    await page.mouse.move(80, 110, { steps: 4 });
    expect(await page.evaluate(() => getSelection()?.toString())).toBe('');
    expect(await pose(page)).toMatchObject({ x: -120, y: 10 });
    await page.mouse.up();
    await expect(inFront(page)).toHaveText('Maths');
    await expect(page.getByText('Swiped by hand: 1')).toBeVisible();
  });

  test('MOT-U-006 MOT-U-007 as one goes, the next grows from 0.92 into its place, and no other moves', async ({
    page,
  }) => {
    await open(page, STORY, 'light', 'apple');
    expect(await startedBy(page, 'PRESENT', '.ui-swipe')).toEqual([
      'ui-swipe__card--front scale 0.92 426 ms',
      'ui-swipe__card--front translate 0px calc(4% + 8px) 426 ms',
      'ui-swipe__card--gone opacity 150 ms',
      'ui-swipe__card--gone visibility 150 ms',
    ]);
    // The one that goes stays over the others.
    expect(await layers(page)).toEqual(['3', '2', '1']);
    await atRest(page);
    await expect(card(page, 'DSA')).toBeHidden();
    expect(await pose(page, 'Maths')).toEqual(IN_PLACE);
  });

  test('ATT-F-030 brought back, it comes from the side it went to, over the one in front', async ({
    page,
  }) => {
    const { frame } = await openStepped(page, STORY);
    await press(page, 'ABSENT');
    // Sent off by a button, it has left within the 150 ms of `exit`.
    await page.clock.runFor(180);
    expect(await pose(page)).toMatchObject({ x: Math.round(-12 * WIDTH) / 10, degrees: -14 });
    // At rest there, not at the speed it left with.
    await page.clock.runFor(100);
    await press(page, 'Undo');
    await expect(inFront(page)).toHaveText('DSA');
    const path = [(await pose(page)).x];
    while (path.length < 40 && path.at(-1) !== 0) {
      await frame();
      path.push((await pose(page)).x);
    }
    expect(path.at(0)).toBeLessThan(-WIDTH);
    expect(path).toEqual([...path].sort((a, b) => a - b));
    expect(path.at(-1)).toBe(0);
    expect(await layers(page)).toEqual(['2', '1', '1']);
  });

  test('MOT-U-009 brought back in mid-flight, it turns round where it is', async ({ page }) => {
    const { frame } = await openStepped(page, STORY);
    await press(page, 'PRESENT');
    await page.clock.runFor(80);
    const flying = await pose(page);
    expect(flying.x).toBeGreaterThan(20);
    expect(flying.x).toBeLessThan(WIDTH);
    await press(page, 'Undo');
    await expect(inFront(page)).toHaveText('DSA');
    // It still goes on for a moment, at the speed it had.
    await frame();
    const turning = await pose(page);
    expect(turning.x).toBeGreaterThan(flying.x);
    expect(turning.x - flying.x).toBeLessThan(120);
    await page.clock.resume();
    await expect.poll(() => pose(page)).toEqual(IN_PLACE);
    await atRest(page);
    await expect(card(page, 'DSA')).toHaveCSS('opacity', '1');
  });

  test('A11Y-N-001 a screen reader finds the card in front, and no other', async ({ page }) => {
    await open(page, STORY);
    const names = () =>
      page
        .locator('.ui-swipe__card')
        .evaluateAll((all) =>
          all
            .filter((one) => !one.hasAttribute('inert'))
            .map((one) => one.querySelector('h2')?.textContent),
        );
    expect(await names()).toEqual(['DSA']);
    await press(page, 'NO CLASS');
    await frames(page);
    expect(await names()).toEqual(['Maths']);
    // The stamps are for the eye.
    expect(await page.locator(FRONT).ariaSnapshot()).toBe(
      '- heading "Maths" [level=2]\n- paragraph: Mathematical Foundations of Computer Applications',
    );
  });
});
