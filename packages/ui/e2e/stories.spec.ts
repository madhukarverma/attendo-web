import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// The story checks (Stage 1 TG9, spec 9.6, 14.1). Every story of the built Storybook opens in
// Light and Dark, passes axe and matches its screenshot baseline (14.1 Visual, TG15): the
// baselines come from Playwright's container image (e2e/in-container.mjs), since fonts render
// differently on each machine; a change shows as an image diff in the pull request. The 9.6
// sizes are measured too, and the motion rules are checked in the browser.

interface IndexEntry {
  id: string;
  type: string;
  title: string;
  name: string;
}

function readStories(): IndexEntry[] {
  const file = new URL('../storybook-static/index.json', import.meta.url);
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    throw new Error('No built Storybook: run `pnpm --filter @attendo/ui build-storybook` first.');
  }
  const index = JSON.parse(text) as { entries: Record<string, IndexEntry> };
  return Object.values(index.entries).filter((entry) => entry.type === 'story');
}

const STORIES = readStories();
const THEMES = ['light', 'dark'] as const;
type Motion = 'apple' | 'none';

async function open(page: Page, id: string, theme = 'light', motion: Motion = 'none') {
  const globals = `theme:${theme};motion:${motion}`;
  await page.goto(`/iframe.html?id=${id}&viewMode=story&globals=${globals}`);
  await page.locator('#storybook-root > *').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

/** The element's box, rounded to whole pixels. */
async function box(page: Page, selector: string) {
  const found = await page.locator(selector).first().boundingBox();
  if (found === null) throw new Error(`${selector} is not on the page`);
  return {
    x: Math.round(found.x),
    y: Math.round(found.y),
    width: Math.round(found.width),
    height: Math.round(found.height),
  };
}

test('the built Storybook has the component stories', () => {
  const titles = new Set(STORIES.map((story) => story.title));
  for (const name of [
    'Button',
    'TextField',
    'Card',
    'SegmentedControl',
    'Chip',
    'Toast',
    'EmptyState',
    'ErrorNote',
    'Skeleton',
    'Navigation',
    'ProgressDots',
  ]) {
    expect(titles).toContain(`Components/${name}`);
  }
});

for (const story of STORIES) {
  for (const theme of THEMES) {
    test(`A11Y-N-001 14.1 ${story.title}: ${story.name} in ${theme} passes axe and looks as before`, async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await open(page, story.id, theme);
      // First, while the "Shown" toasts are still up (they leave after 5 seconds); soft, so axe
      // still reports on a page that changed.
      await expect.soft(page).toHaveScreenshot(`${story.id}-${theme}.png`);
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      const found = violations.map(
        ({ id, help, nodes }) =>
          `${id}: ${help} (${nodes.map((node) => node.target.join(' ')).join(', ')})`,
      );
      expect(found).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
}

test.describe('9.6 sizes', () => {
  test('buttons are 48 px, small ones 40 px with a 44 px hit area', async ({ page }) => {
    await open(page, 'components-button--primary');
    expect((await box(page, '.ui-button')).height).toBe(48);

    await open(page, 'components-button--small');
    const small = await box(page, '.ui-button');
    expect(small.height).toBe(40);
    const centre = small.x + small.width / 2;
    // 1 px outside the drawn button, still inside the 44 px hit area, a tap lands on it.
    const hit = await page.evaluate(
      ([x, above, below]) =>
        [above, below].map((y) => document.elementFromPoint(x, y)?.closest('.ui-button') !== null),
      [centre, small.y - 1, small.y + small.height + 1] as const,
    );
    expect(hit).toEqual([true, true]);
    const miss = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x, y)?.closest('.ui-button') ?? null,
      [centre, small.y - 4] as const,
    );
    expect(miss).toBeNull();
  });

  test('loading keeps the width and focus, and blocks presses', async ({ page }) => {
    await open(page, 'components-button--loading-with-icon');
    const button = page.locator('.ui-button');
    // aria-disabled, not disabled: a button that starts loading keeps keyboard focus.
    await expect(button).not.toHaveAttribute('disabled');
    await expect(button).toHaveAttribute('aria-disabled', 'true');
    await expect(button).toHaveAttribute('aria-busy', 'true');
    await button.focus();
    await expect(button).toBeFocused();
    await expect(page.locator('.ui-spinner')).toHaveCount(1);
    const loading = await box(page, '.ui-button');
    await open(page, 'components-button--with-icon');
    expect((await box(page, '.ui-button')).height).toBe(loading.height);
  });

  test('icon buttons are 44 by 44 and named', async ({ page }) => {
    await open(page, 'components-button--icon');
    const buttons = page.locator('.ui-icon-button');
    await expect(buttons).toHaveCount(3);
    for (const button of await buttons.all()) {
      const found = await button.boundingBox();
      expect([Math.round(found?.width ?? 0), Math.round(found?.height ?? 0)]).toEqual([44, 44]);
      await expect(button).toHaveAttribute('aria-label', /\w/);
    }
  });

  test('text fields are 48 px and tie the error and its code to the input', async ({ page }) => {
    await open(page, 'components-textfield--with-error');
    expect((await box(page, '.ui-field__input')).height).toBe(48);
    const input = page.getByLabel('Email');
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect(input).toHaveAccessibleDescription(
      'Enter an email address like name@example.com. (AUTH-101)',
    );
  });

  test('chips are 32 px with a 44 px hit area and report their state', async ({ page }) => {
    await open(page, 'components-chip--selected');
    const chip = await box(page, '.ui-chip');
    expect(chip.height).toBe(32);
    const centre = chip.x + chip.width / 2;
    const hit = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x, y)?.closest('.ui-chip') !== null,
      [centre, chip.y - 5] as const,
    );
    expect(hit).toBe(true);
    await expect(page.locator('.ui-chip')).toHaveAttribute('aria-pressed', 'true');
  });

  test('the segmented control is 44 px and a radio group', async ({ page }) => {
    await open(page, 'components-segmentedcontrol--third-selected');
    expect((await box(page, '.ui-segmented')).height).toBe(44);
    await expect(page.getByRole('radiogroup', { name: 'Theme' })).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Match device' })).toBeChecked();
    await page.getByRole('radio', { name: 'Match device' }).focus();
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
  });

  test('phones get a 64 px bottom bar with the 5 primary items', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, 'components-navigation--on-a-child-page');
    const bar = await box(page, '.ui-nav');
    expect(bar.height).toBe(64);
    expect(bar.y + bar.height).toBe(844);
    expect(bar.width).toBe(390);
    await expect(page.locator('.ui-nav__list--more')).toBeHidden();
    const current = page.locator('[aria-current="page"]');
    await expect(current).toHaveCount(1);
    await expect(current).toHaveText('Classes');
  });

  test('wide screens get a 248 px sidebar with the secondary items', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page, 'components-navigation--on-a-secondary-page');
    const side = await box(page, '.ui-nav');
    expect([side.x, side.y, side.width, side.height]).toEqual([0, 0, 248, 800]);
    await expect(page.locator('.ui-nav__list--more')).toBeVisible();
    await expect(page.locator('[aria-current="page"]')).toHaveText('Settings');
  });

  test('toasts sit at the bottom centre, above the bar on phones', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, 'components-toast--shown-with-action');
    const toast = page.locator('.ui-toast');
    await expect(toast).toBeVisible();
    await expect(toast).toContainText('Marked present in Data Structures');
    await expect(toast.getByRole('button', { name: 'Undo' })).toBeVisible();
    // The region is named with the label the app gives (sonner adds its Alt+T shortcut).
    await expect(page.locator('section[aria-label^="Notifications"]')).toHaveCount(1);
    const found = await box(page, '.ui-toast');
    expect(Math.abs(found.x + found.width / 2 - 195)).toBeLessThanOrEqual(1);
    // Clear of the 64 px bar and its 16 px gap.
    expect(found.y + found.height).toBeLessThanOrEqual(844 - 64 - 16);
  });

  test('A11Y-N-001 the toast and its action show the focus ring from the keyboard', async ({
    page,
  }) => {
    await open(page, 'components-toast--shown-with-action');
    await expect(page.locator('.ui-toast')).toBeVisible();
    const ring = () =>
      page.evaluate(() => {
        const focused = document.activeElement;
        if (focused === null) return 'nothing focused';
        const style = getComputedStyle(focused);
        return `${focused.className} ${style.outlineStyle} ${style.outlineWidth}`;
      });
    // Show toast, then the toast, then its Undo button.
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    expect(await ring()).toMatch(/^ui-toast .*solid 3px$/);
    await page.keyboard.press('Tab');
    expect(await ring()).toMatch(/^ui-toast__action .*solid 3px$/);
  });

  test('the onboarding step dots (8.2) mark done, current and to do', async ({ page }) => {
    await open(page, 'components-progressdots--second-step');
    await expect(page.getByRole('img', { name: 'Step 2 of 4' })).toBeVisible();
    await expect(page.locator('.ui-dots__dot--done')).toHaveCount(1);
    await expect(page.locator('.ui-dots__dot--current')).toHaveCount(1);
    await expect(page.locator('.ui-dots__dot--todo')).toHaveCount(2);
  });
});

test.describe('9.8 motion in the browser', () => {
  /** The pill's left edge over time, sampled inside the page so no round trip skews it. */
  function pillTrack(page: Page) {
    return page.evaluate(async () => {
      const pill = document.querySelector('.ui-segmented__pill');
      const radios = [...document.querySelectorAll<HTMLInputElement>('.ui-segmented input')];
      if (pill === null || radios.length !== 3) throw new Error('No segmented control');
      const left = () => pill.getBoundingClientRect().left;
      const wait = (ms: number) =>
        new Promise<void>((resolve) => {
          setTimeout(resolve, ms);
        });
      const frame = () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            resolve();
          });
        });
      const start = left();
      radios[0]?.click();
      await wait(90);
      const mid = left();
      radios[1]?.click();
      await frame();
      const afterInterrupt = left();
      await wait(700);
      const end = left();
      return { start, mid, afterInterrupt, end };
    });
  }

  test('MOT-U-009 the segment pill is interrupted mid-slide and goes on from there', async ({
    page,
  }) => {
    await open(page, 'components-segmentedcontrol--third-selected', 'light', 'apple');
    const { start, mid, afterInterrupt, end } = await pillTrack(page);
    const travel = start - end;
    expect(travel).toBeGreaterThan(0);
    // Still moving towards Light when Dark is chosen...
    expect(mid).toBeLessThan(start - 2);
    // ...and the pill goes on from where it was, not from either end.
    expect(Math.abs(afterInterrupt - mid)).toBeLessThan(Math.abs(start - mid));
    // It settles under the middle segment.
    await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
  });

  test('SET-F-030 None mode moves the pill at once', async ({ page }) => {
    await open(page, 'components-segmentedcontrol--third-selected', 'light', 'none');
    const { mid, afterInterrupt, end } = await pillTrack(page);
    // 90 ms after choosing Light, the pill is already under Light (left of Dark)...
    expect(mid).toBeLessThan(end);
    // ...and one frame after choosing Dark it is already under Dark.
    expect(afterInterrupt).toBe(end);
  });

  /** The toast's transitions, as the browser resolves them with sonner's own stylesheet loaded. */
  function toastTiming(page: Page) {
    return page.locator('.ui-toast').evaluate((element) => {
      const style = getComputedStyle(element);
      return { property: style.transitionProperty, duration: style.transitionDuration };
    });
  }

  test('MOT-U-001 toasts enter on the registry timing, only transform and opacity', async ({
    page,
  }) => {
    await open(page, 'components-toast--shown', 'light', 'apple');
    await expect(page.locator('.ui-toast')).toBeVisible();
    expect(await toastTiming(page)).toEqual({
      property: 'transform, opacity',
      duration: '0.2s, 0.2s',
    });
  });

  test('MOT-U-001 toasts leave on the exit timing', async ({ page }) => {
    await open(page, 'components-toast--shown-with-action', 'light', 'apple');
    await expect(page.locator('.ui-toast')).toBeVisible();
    // Press Undo and read the transition the moment sonner marks the toast as leaving.
    const leaving = await page.evaluate(
      () =>
        new Promise<string>((resolve) => {
          const toast = document.querySelector('.ui-toast');
          if (toast === null) throw new Error('No toast');
          new MutationObserver(() => {
            if (toast.getAttribute('data-removed') === 'true') {
              const style = getComputedStyle(toast);
              resolve(`${style.transitionProperty} ${style.transitionDuration}`);
            }
          }).observe(toast, { attributes: true });
          toast.querySelector<HTMLButtonElement>('.ui-toast__action')?.click();
        }),
    );
    expect(leaving).toBe('transform, opacity 0.15s, 0.15s');
  });

  test('SET-F-030 None mode shows toasts at once', async ({ page }) => {
    await open(page, 'components-toast--shown', 'light', 'none');
    await expect(page.locator('.ui-toast')).toBeVisible();
    expect((await toastTiming(page)).duration).toBe('0s, 0s');
  });

  test('MOT-U-005 a primary button presses down 3 px onto its pressed shadow', async ({ page }) => {
    await open(page, 'components-button--primary', 'light', 'apple');
    const button = page.locator('.ui-button');
    const rest = await button.evaluate((element) => getComputedStyle(element).boxShadow);
    const found = await box(page, '.ui-button');
    await page.mouse.move(found.x + found.width / 2, found.y + found.height / 2);
    await page.mouse.down();
    await expect
      .poll(() => button.evaluate((element) => getComputedStyle(element).transform))
      .toBe('matrix(1, 0, 0, 1, 0, 3)');
    const pressed = await button.evaluate((element) => getComputedStyle(element).boxShadow);
    expect(pressed).not.toBe(rest);
    await page.mouse.up();
    await expect
      .poll(() => button.evaluate((element) => getComputedStyle(element).transform))
      .toBe('none');
  });

  test('SET-F-030 the skeleton shimmers only in Apple mode', async ({ page }) => {
    const shimmer = () =>
      page
        .locator('.ui-skeleton')
        .first()
        .evaluate((element) => {
          const after = getComputedStyle(element, '::after');
          return `${after.animationName} ${after.animationPlayState}`;
        });
    await open(page, 'components-skeleton--line', 'light', 'apple');
    expect(await shimmer()).toBe('ui-shimmer running');
    await open(page, 'components-skeleton--line', 'light', 'none');
    expect(await shimmer()).toMatch(/^none /);
  });
});
