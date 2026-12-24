import type { Page } from '@playwright/test';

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
