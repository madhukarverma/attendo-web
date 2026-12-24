import { expect, type Page } from '@playwright/test';

// What the story checks share: opening a story, measuring it, and reading what a press animates.

export const PHONE = { width: 390, height: 844 };

export type Motion = 'apple' | 'none';

export async function open(page: Page, id: string, theme = 'light', motion: Motion = 'none') {
  const globals = `theme:${theme};motion:${motion}`;
  await page.goto(`/iframe.html?id=${id}&viewMode=story&globals=${globals}`);
  // Attached, not visible: a story that is all fixed bars and panels leaves its wrapper empty.
  await page.locator('#storybook-root > *').first().waitFor({ state: 'attached' });
  await page.evaluate(() => document.fonts.ready);
}

/** The element's box, rounded to whole pixels. */
export async function box(page: Page, selector: string) {
  const found = await page.locator(selector).first().boundingBox();
  if (found === null) throw new Error(`${selector} is not on the page`);
  return {
    x: Math.round(found.x),
    y: Math.round(found.y),
    width: Math.round(found.width),
    height: Math.round(found.height),
  };
}

/** Presses a button or a menu's item and reads, on their first frame, the transitions it started inside an
 * element: on what, of which property (with its start, if it moves something) and how long. */
export function startedBy(page: Page, button: string, inside: string) {
  return page.evaluate(
    async ([text, selector]) => {
      const buttons = [...document.querySelectorAll<HTMLElement>('button, [role="menuitem"]')];
      const named = ({ textContent, ariaLabel }: Element) =>
        [textContent, ariaLabel].includes(text);
      buttons.find(named)?.click();
      await new Promise(requestAnimationFrame);
      const running = document.querySelector(selector)?.getAnimations({ subtree: true }) ?? [];
      return running
        .map((animation) => {
          const { effect, transitionProperty: property } = animation as CSSTransition;
          if (!(effect instanceof KeyframeEffect)) throw new Error('Not a transition');
          const moves = ['transform', 'translate', 'scale'].includes(property);
          const from = moves ? ` ${String(effect.getKeyframes()[0]?.[property])}` : '';
          const on = [...(effect.target?.classList ?? [])].at(-1) ?? '';
          return `${on} ${property}${from} ${String(effect.getTiming().duration)} ms`;
        })
        .sort();
    },
    [button, inside] as const,
  );
}

/** Lets the browser draw: what a press sets off is done, or on its way. */
export const frames = (page: Page) =>
  page.evaluate(async () => {
    for (let frame = 0; frame < 3; frame += 1) await new Promise(requestAnimationFrame);
  });

/** Waits until nothing on the page moves. */
export const atRest = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);

/** How long a check's own frame is, in ms: the browser draws at least once in it. */
export const FRAME = 20;

/** Opens a story, at rest, whose springs stand still until the check asks for a frame. */
export async function openStepped(page: Page, story: string) {
  await page.clock.install();
  await open(page, story, 'light', 'apple');
  await atRest(page);
  await page.clock.pauseAt(Date.now() + 60_000);
  return {
    frame: async () => {
      // The page hears of a finger's moves with a frame of the browser's own, whatever its clock says.
      await page.evaluate(
        () =>
          new Promise<void>((resolve) => {
            new ResizeObserver((_sizes, observer) => {
              observer.disconnect();
              resolve();
            }).observe(document.body);
          }),
      );
      await page.clock.runFor(FRAME);
    },
  };
}

/** A finger, through the browser's own input: it goes down on the middle of an element, moves and
 * lifts. Its events carry their own times, so its speed doesn't hang on how busy this computer is;
 * on a stepped clock the page gives them its own time. */
export async function finger(page: Page, selector: string, drawn = () => frames(page)) {
  const client = await page.context().newCDPSession(page);
  const { x, y, width, height } = await box(page, selector);
  const touch = { x: x + width / 2, y: y + height / 2 };
  let timestamp = Date.now() / 1000;
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel') =>
    client.send('Input.dispatchTouchEvent', {
      type,
      timestamp,
      touchPoints: type === 'touchStart' || type === 'touchMove' ? [touch] : [],
    });
  await send('touchStart');
  return {
    /** Moves by some pixels at a time, every 16 ms: down or (below 0) up, or `[across, down]`. */
    async move(...steps: (number | [across: number, down: number])[]) {
      for (const step of steps) {
        const [across, down] = typeof step === 'number' ? [0, step] : step;
        touch.x += across;
        touch.y += down;
        timestamp += 0.016;
        await send('touchMove');
      }
      await drawn();
    },
    /** Lifts, so many ms after its last move. */
    async lift(rest = 16) {
      timestamp += rest / 1000;
      await send('touchEnd');
    },
    /** The browser takes it over, for a gesture of its own. */
    async cancel() {
      await send('touchCancel');
    },
  };
}
