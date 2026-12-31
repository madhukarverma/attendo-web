import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { box, frames, open, PHONE, startedBy, type Motion } from './story';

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

/** Something to look at: a story as it opens or, with its own name, after `act` or on a phone. */
interface Look {
  id: string;
  title: string;
  story: string;
  viewport?: { width: number; height: number };
  act?: (page: Page) => Promise<void>;
}

const LOOKS: Look[] = [
  ...STORIES.map(({ id, title, name }) => ({ id, title: `${title}: ${name}`, story: id })),
  {
    id: 'components-menu--open',
    title: 'Components/Menu: Open',
    story: 'components-menu--closed',
    act: (page) => page.getByRole('button', { name: 'Your account' }).click(),
  },
  {
    id: 'components-sheet--open-on-a-phone',
    title: 'Components/Sheet: Open on a phone',
    story: 'components-sheet--open',
    viewport: PHONE,
  },
  {
    id: 'components-sheet--long-on-a-phone',
    title: 'Components/Sheet: Long on a phone',
    story: 'components-sheet--long',
    viewport: { width: 320, height: 568 },
  },
  {
    id: 'components-sheet--with-foot-on-a-phone',
    title: 'Components/Sheet: With foot on a phone',
    story: 'components-sheet--with-foot',
    viewport: { width: 320, height: 568 },
  },
  ...['ordinary-week', 'saturday-and-overlap', 'long-names', 'free-day'].map((story): Look => ({
    id: `components-weekgrid--${story}-on-a-phone`,
    title: `Components/WeekGrid: ${story} on a phone`,
    story: `components-weekgrid--${story}`,
    viewport: PHONE,
  })),
  {
    id: 'components-monthgrid--six-weeks-on-a-phone',
    title: 'Components/MonthGrid: Six weeks on a phone',
    story: 'components-monthgrid--six-weeks',
    viewport: { width: 320, height: 568 },
  },
  // The focus ring lies over what is next to it.
  {
    id: 'components-weekgrid--focused',
    title: 'Components/WeekGrid: Focused',
    story: 'components-weekgrid--subject-colours',
    act: (page) => page.getByRole('button', { name: /^One/ }).focus(),
  },
  {
    id: 'components-monthgrid--focused',
    title: 'Components/MonthGrid: Focused',
    story: 'components-monthgrid--six-weeks',
    act: (page) => page.getByRole('button', { name: 'Tue, 18 August' }).focus(),
  },
  // ATT-F-020: the stamp of each side a card can be swiped to.
  ...Object.entries({ right: [90, 0], left: [-90, 0], down: [0, 60], up: [0, -60] }).map(
    ([side, [across = 0, down = 0]]): Look => ({
      id: `components-swipestack--held-${side}`,
      title: `Components/SwipeStack: Held ${side}`,
      story: 'components-swipestack--full',
      viewport: PHONE,
      act: async (page) => {
        await page.mouse.move(195, 120);
        await page.mouse.down();
        await page.mouse.move(195 + across, 120 + down);
        await frames(page);
      },
    }),
  ),
];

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
    'Mascot',
    'MovingMascot',
    'Nucleotide',
    'MarkButtons',
    'ProgressBar',
    'Sheet',
    'Menu',
    'SwipeStack',
    'SelectField',
    'TextAreaField',
    'DayKind',
    'MonthGrid',
    'WeekGrid',
  ]) {
    expect(titles).toContain(`Components/${name}`);
  }
});

for (const { id, title, story, viewport, act } of LOOKS) {
  for (const theme of THEMES) {
    test(`A11Y-N-001 14.1 ${title} in ${theme} passes axe and looks as before`, async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      if (viewport) await page.setViewportSize(viewport);
      await open(page, story, theme);
      await act?.(page);
      // First, while the "Shown" toasts are still up (they leave after 5 seconds); soft, so axe
      // still reports on a page that changed.
      await expect.soft(page).toHaveScreenshot(`${id}-${theme}.png`);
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

  test('A11Y-N-001 a button that is off for now looks disabled, and keeps the focus', async ({
    page,
  }) => {
    await open(page, 'components-button--icon-off');
    const named = (name: string) => page.getByRole('button', { name });
    const look = (name: string) =>
      named(name).evaluate((element) => {
        const { color, backgroundColor, borderColor, boxShadow, cursor } =
          getComputedStyle(element);
        return { color, backgroundColor, borderColor, boxShadow, cursor };
      });
    const disabled = await look('Redo');
    for (const name of ['Undo', 'Done']) {
      await named(name).focus();
      await expect(named(name)).toBeFocused();
      expect(await look(name)).toEqual(disabled);
    }
    // Pressed, it doesn't go down.
    await named('Undo').hover();
    await page.mouse.down();
    expect(await look('Undo')).toEqual(disabled);
    await expect(named('Undo')).toHaveCSS('transform', 'none');
    await page.mouse.up();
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

  test('a list of choices and a time are as high and wide as a text field', async ({ page }) => {
    const sizes = [];
    for (const [story, label] of [
      ['textfield--rest', 'Email'],
      ['textfield--time', 'Starts at'],
      ['textfield--date-not-chosen', 'First day'],
      ['selectfield--long-choice', 'Subject'],
    ] as const) {
      await open(page, `components-${story}`);
      await expect(page.getByLabel(label)).toBeVisible();
      const { width, height } = await box(page, '.ui-field__input');
      sizes.push([width, height]);
    }
    expect(sizes).toEqual(Array.from({ length: 4 }, () => [360, 48]));

    // The caret is only drawn: a press on it is the list's.
    const caret = await box(page, '.ui-field__caret');
    const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, [
      caret.x + 10,
      caret.y + 10,
    ] as const);
    expect(hit).toBe('SELECT');
    await page.getByLabel('Subject').focus();
    await page.keyboard.press('ArrowUp');
    await expect(page.getByLabel('Subject')).toHaveValue('dbms');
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

  test('PERF-N-004 a pressed item has the capsule at once, and a spinner for its icon after 400 ms', async ({
    page,
  }) => {
    for (const motion of ['apple', 'none'] as const) {
      await open(page, 'components-navigation--on-its-way', 'light', motion);
      const seen = await page.evaluate(() => {
        const capsule = (href: string) =>
          getComputedStyle(document.querySelector(`.ui-nav__item[href="${href}"]`) ?? document.body)
            .backgroundColor;
        const icon = document.querySelector('.ui-nav__icon:has(> .ui-spinner)');
        /** Which of the icon and the spinner shows, so long after the press. */
        const after = (time: number) => {
          for (const animation of icon?.getAnimations({ subtree: true }) ?? []) {
            animation.pause();
            animation.currentTime = time;
          }
          return [...(icon?.children ?? [])]
            .filter((element) => getComputedStyle(element).visibility === 'visible')
            .map(({ tagName }) => tagName.toLowerCase());
        };
        return {
          pressed: capsule('/classes'),
          current: capsule('/'),
          shows: [0, 399, 401, 60_000].map(after),
        };
      });
      expect(seen).toEqual({
        pressed: 'oklch(0.86 0.17 92)',
        current: 'rgba(0, 0, 0, 0)',
        shows: [['svg'], ['svg'], ['span'], ['span']],
      });
    }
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
    // Its action is at the end, 44 px high to press (9.9) in a toast of 52.
    const undo = await box(page, '.ui-toast__action');
    expect([found.height, undo.height]).toEqual([52, 44]);
    expect(found.x + found.width - (undo.x + undo.width)).toBe(8);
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

  test('9.5 a card that does something has a border of 2 px, any other one of 1 px', async ({
    page,
  }) => {
    for (const [story, width] of [
      ['components-card--interactive', '2px'],
      ['components-swipestack--full', '2px'],
      ['components-card--static', '1px'],
    ] as const) {
      await open(page, story);
      await expect(page.locator('.ui-card').first()).toHaveCSS('border-width', width);
    }
  });

  test('the onboarding step dots (8.2) mark done, current and to do', async ({ page }) => {
    await open(page, 'components-progressdots--second-step');
    await expect(page.getByRole('img', { name: 'Step 2 of 4' })).toBeVisible();
    await expect(page.locator('.ui-dots__dot--done')).toHaveCount(1);
    await expect(page.locator('.ui-dots__dot--current')).toHaveCount(1);
    await expect(page.locator('.ui-dots__dot--todo')).toHaveCount(2);
  });

  test('mark buttons are one 44 px track, pressed and cleared from the keyboard', async ({
    page,
  }) => {
    await open(page, 'components-markbuttons--nothing-marked');
    const track = await box(page, '.ui-segmented');
    expect(track.height).toBe(44);
    // The whole height of the track belongs to its buttons, also where only the track shows.
    const hit = await page.evaluate(
      ([x, top, bottom]) =>
        [top, bottom].map((y) => document.elementFromPoint(x, y)?.textContent ?? ''),
      [track.x + track.width / 2, track.y + 1, track.y + track.height - 2] as const,
    );
    expect(hit).toEqual(['Absent', 'Absent']);

    const absent = page
      .getByRole('group', { name: 'Data Structures, 15 September' })
      .getByRole('button', { name: 'Absent' });
    await absent.focus();
    await page.keyboard.press('Enter');
    await expect(absent).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[aria-pressed="true"]')).toHaveCount(1);
    await page.keyboard.press('Space');
    await expect(absent).toHaveAttribute('aria-pressed', 'false');
  });

  test('A11Y-N-001 the focus ring of a mark button lies over a pressed one beside it', async ({
    page,
  }) => {
    await open(page, 'components-markbuttons--nothing-marked');
    await page.getByRole('button', { name: 'Absent' }).focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByRole('button', { name: 'Present' })).toBeFocused();
    await expect(page).toHaveScreenshot('components-markbuttons--focus-ring-light.png');
  });

  test('mark buttons fit their longest label beside its check on a 320 px phone', async ({
    page,
  }) => {
    await open(page, 'components-markbuttons--narrow');
    const button = page.locator('[aria-pressed="true"]');
    expect(await button.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
    // One line of 14 px text.
    const lines = await button.evaluate((element) => {
      const text = document.createRange();
      text.selectNodeContents(element);
      return new Set([...text.getClientRects()].map((rect) => Math.round(rect.bottom))).size;
    });
    expect(lines).toBeLessThanOrEqual(2);
  });

  test('the progress bar is 10 px, filled to its value, with a 2 px mark at the target', async ({
    page,
  }) => {
    await open(page, 'components-progressbar--above-target');
    const bar = await box(page, '.ui-bar');
    expect(bar.height).toBe(10);
    const fill = await page.locator('.ui-bar__fill').boundingBox();
    expect(fill?.x).toBe(bar.x);
    expect((fill?.width ?? 0) / bar.width).toBeCloseTo(0.82, 2);
    const target = await page.locator('.ui-bar__target').boundingBox();
    expect(target?.width).toBe(2);
    expect(((target?.x ?? 0) + 1 - bar.x) / bar.width).toBeCloseTo(0.75, 2);
    await expect(page.getByRole('img', { name: '82%, target 75%' })).toBeVisible();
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

  const figure = (page: Page) => page.locator('.ui-mascot__figure').first();

  /** The mascot's loop as the browser plays it: `none`, or its name and whether it runs. */
  function loop(page: Page) {
    return figure(page).evaluate((element) => {
      const { animationName, animationPlayState } = getComputedStyle(element);
      return animationName === 'none' ? 'none' : `${animationName} ${animationPlayState}`;
    });
  }

  /** The loop's period, what it animates, and how the mascot stands at some moments of it (ms):
   * how high, how wide and tall against its size, and how far it leans, in degrees. */
  function poses(page: Page, moments: number[]) {
    return figure(page).evaluate((element, times) => {
      const [animation] = element.getAnimations();
      if (!(animation?.effect instanceof KeyframeEffect)) throw new Error('No loop');
      animation.pause();
      const frames = animation.effect.getKeyframes();
      const notMoving = new Set(['offset', 'computedOffset', 'easing', 'composite']);
      const round = (value: number) => Math.round(value * 100) / 100 + 0;
      return {
        period: animation.effect.getTiming().duration,
        animates: [...new Set(frames.flatMap((frame) => Object.keys(frame)))].filter(
          (name) => !notMoving.has(name),
        ),
        poses: times.map((time) => {
          animation.currentTime = time;
          const { a, b, c, d, f } = new DOMMatrix(getComputedStyle(element).transform);
          return {
            up: round(-f),
            wide: round(Math.hypot(a, b)),
            tall: round(Math.hypot(c, d)),
            leans: round((Math.atan2(b, a) * 180) / Math.PI),
          };
        }),
      };
    }, moments);
  }

  const UPRIGHT = { up: 0, wide: 1, tall: 1, leans: 0 };

  test('MOT-U-005 9.7 the happy mascot hops 6% of its height and squashes 3% on landing', async ({
    page,
  }) => {
    await open(page, 'components-movingmascot--happy', 'light', 'apple');
    await expect.poll(() => loop(page)).toBe('ui-hop running');
    expect(await poses(page, [0, 360, 720, 864, 1_799.99])).toEqual({
      period: 1_800,
      animates: ['transform'],
      poses: [
        UPRIGHT,
        { ...UPRIGHT, up: 7.2 },
        UPRIGHT,
        { ...UPRIGHT, wide: 1.03, tall: 0.97 },
        UPRIGHT,
      ],
    });
  });

  test('9.7 the sad one sways 6 degrees around its feet, the neutral one breathes 1%', async ({
    page,
  }) => {
    await open(page, 'components-movingmascot--sad', 'light', 'apple');
    await expect.poll(() => loop(page)).toBe('ui-sway running');
    expect(await poses(page, [0, 800, 1_600, 2_400, 3_199.99])).toEqual({
      period: 3_200,
      animates: ['transform'],
      poses: [UPRIGHT, { ...UPRIGHT, leans: 6 }, UPRIGHT, { ...UPRIGHT, leans: -6 }, UPRIGHT],
    });
    expect(
      await figure(page).evaluate((element) => getComputedStyle(element).transformOrigin),
    ).toBe('60px 100px');

    await open(page, 'components-movingmascot--neutral', 'light', 'apple');
    await expect.poll(() => loop(page)).toBe('ui-breathe running');
    expect(await poses(page, [0, 450, 900, 1_350, 1_799.99])).toEqual({
      period: 1_800,
      animates: ['transform'],
      poses: [
        UPRIGHT,
        { ...UPRIGHT, wide: 1.01, tall: 1.01 },
        UPRIGHT,
        { ...UPRIGHT, wide: 0.99, tall: 0.99 },
        UPRIGHT,
      ],
    });
  });

  /** Moves the story down by some room above it: 3000 px puts it off screen. */
  function moveDown(page: Page, by: number) {
    return page.evaluate((px) => {
      document.body.style.paddingTop = `${String(px)}px`;
    }, by);
  }

  test('9.7 the mascots pause off screen and in a hidden tab, and go on after', async ({
    page,
  }) => {
    await open(page, 'components-movingmascot--happy', 'light', 'apple');
    await expect.poll(() => loop(page)).toBe('ui-hop running');
    await moveDown(page, 3_000);
    await expect.poll(() => loop(page)).toBe('ui-hop paused');
    await moveDown(page, 0);
    await expect.poll(() => loop(page)).toBe('ui-hop running');

    const hide = (hidden: boolean) =>
      page.evaluate((value) => {
        Object.defineProperty(document, 'hidden', { configurable: true, value });
        document.dispatchEvent(new Event('visibilitychange'));
      }, hidden);
    await hide(true);
    await expect.poll(() => loop(page)).toBe('ui-hop paused');
    await hide(false);
    await expect.poll(() => loop(page)).toBe('ui-hop running');
  });

  /** The mode on <html>, where the app puts a stored choice before its first paint, and on the
   * MotionRoot inside it. */
  function setModes(page: Page, onHtml: Motion | null, onRoot: Motion | null) {
    return page.evaluate(
      (modes) => {
        for (const [element, mode] of [
          [document.documentElement, modes[0]],
          [document.querySelector('.ui-motion-root'), modes[1]],
        ] as const) {
          if (mode === null) element?.removeAttribute('data-motion');
          else element?.setAttribute('data-motion', mode);
        }
      },
      [onHtml, onRoot] as const,
    );
  }

  test('SET-F-030 the mascots move in Apple mode only, whatever wraps them', async ({ page }) => {
    await open(page, 'components-movingmascot--happy', 'light', 'none');
    await expect(page.locator('.ui-mascot-stage--on-screen')).toBeVisible();
    expect(await loop(page)).toBe('none');

    await open(page, 'components-movingmascot--happy', 'light', 'apple');
    for (const [onHtml, onRoot, expected] of [
      [null, 'apple', 'ui-hop running'],
      ['apple', 'none', 'none'],
      ['none', 'apple', 'none'],
      [null, null, 'none'],
    ] as const) {
      await setModes(page, onHtml, onRoot);
      await expect
        .poll(() => loop(page), `<html> ${String(onHtml)}, MotionRoot ${String(onRoot)}`)
        .toBe(expected);
    }
  });

  test('MOT-U-009 a new mood shows on the face at once, and in the movement after the loop', async ({
    page,
  }) => {
    await open(page, 'components-movingmascot--new-mood', 'light', 'apple');
    await expect.poll(() => loop(page)).toBe('ui-hop running');
    // What happens to the movement, in order.
    await page.locator('.ui-mascot-stage').evaluate((stage: HTMLElement) => {
      const log: string[] = [];
      Object.assign(globalThis, { log });
      stage.addEventListener('animationiteration', () => log.push('the loop ends'), true);
      new MutationObserver(() => log.push(String(stage.dataset.loop))).observe(stage, {
        attributeFilter: ['data-loop'],
      });
    });
    const log = () => page.evaluate(() => (globalThis as unknown as { log: string[] }).log);
    const mouth = page.locator('.ui-mascot__face').last();
    const smile = await mouth.getAttribute('d');
    // In the middle of a hop, which stands still here so the moment can't pass.
    await poses(page, [360]);
    await page.getByText('Sad').click();
    await expect(mouth).not.toHaveAttribute('d', String(smile));
    expect(await log()).toEqual([]);
    // The hop goes on, ends on its feet, and the sway takes over.
    await figure(page).evaluate((element) => {
      for (const animation of element.getAnimations()) animation.play();
    });
    await expect.poll(() => loop(page)).toBe('ui-sway running');
    expect(await log()).toEqual(['the loop ends', 'sad']);

    // Off screen nobody sees a jump, so the movement changes with the face.
    await moveDown(page, 3_000);
    await expect.poll(() => loop(page)).toBe('ui-sway paused');
    await page.getByRole('radio', { name: 'Neutral' }).evaluate((radio) => {
      (radio as HTMLInputElement).click();
    });
    await expect.poll(() => loop(page)).toBe('ui-breathe paused');
  });

  const SLIDING_TOGETHER = [
    'ui-mascot--base opacity 600 ms',
    'ui-mascot--base transform translateX(35%) 600 ms',
    'ui-mascot--pentose opacity 600 ms',
    'ui-mascot--phosphate opacity 600 ms',
    'ui-mascot--phosphate transform translateX(-35%) 600 ms',
  ];

  test('9.7 the onboarding finish slides the outer shapes in once, in 600 ms', async ({ page }) => {
    await open(page, 'components-nucleotide--play-again', 'light', 'apple');
    const still = await page.locator('.ui-nucleotide').boundingBox();
    expect(await startedBy(page, 'Play again', '.ui-nucleotide')).toEqual(SLIDING_TOGETHER);
    // Then it stays: nothing is left running, and the drawing takes the room it always did.
    await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
    expect(await page.locator('.ui-nucleotide').boundingBox()).toEqual(still);
  });

  test('SET-F-030 the finish is still in None mode, on the first paint too', async ({ page }) => {
    await open(page, 'components-nucleotide--play-again', 'light', 'none');
    expect(await startedBy(page, 'Play again', '.ui-nucleotide')).toEqual([]);

    // The server draws the app in Apple mode; only <html> knows better until the app has read the
    // setting: a stored None, or no choice on a device that asks for reduced motion.
    await open(page, 'components-nucleotide--play-again', 'light', 'apple');
    await setModes(page, 'none', 'apple');
    expect(await startedBy(page, 'Play again', '.ui-nucleotide')).toEqual([]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await setModes(page, null, 'apple');
    expect(await startedBy(page, 'Play again', '.ui-nucleotide')).toEqual([]);
    // Apple, picked on that device, wins.
    await setModes(page, 'apple', 'apple');
    expect(await startedBy(page, 'Play again', '.ui-nucleotide')).toEqual(SLIDING_TOGETHER);
  });

  test('MOT-U-002 marking changes the colour in 100 ms and pops the check once', async ({
    page,
  }) => {
    // Every transition from the first paint on, with the button it ran in.
    await page.addInitScript(() => {
      const ran: string[] = [];
      Object.assign(globalThis, { ran });
      document.addEventListener(
        'transitionrun',
        ({ target, propertyName }) => {
          const button = (target as Element).closest('button')?.textContent ?? '';
          ran.push(`${button} ${propertyName}`);
        },
        true,
      );
    });
    const ran = () => page.evaluate(() => (globalThis as unknown as { ran: string[] }).ran.sort());
    await open(page, 'components-markbuttons--marked', 'light', 'apple');
    // A mark that was already there doesn't pop when the page opens. The browser reports a
    // transition on the frame after it starts.
    await page.evaluate(async () => {
      for (let frame = 0; frame < 3; frame += 1) await new Promise(requestAnimationFrame);
    });
    expect(await ran()).toEqual([]);

    expect(await startedBy(page, 'Absent', '[aria-pressed="true"]')).toEqual([
      'ui-mark background-color 100 ms',
      'ui-mark color 100 ms',
      'ui-mark__check transform scale(0.9) 355 ms',
    ]);
  });

  test('MOT-U-002 another day’s marks show at once', async ({ page }) => {
    await open(page, 'components-markbuttons--another-day', 'light', 'apple');
    expect(await startedBy(page, 'Absent', '.ui-segmented')).not.toEqual([]);
    for (const pressed of [0, 1]) {
      await page.waitForFunction(() => document.getAnimations().length === 0);
      expect(await startedBy(page, 'The other day', '.ui-segmented')).toEqual([]);
      await expect(page.locator('.ui-segmented [aria-pressed="true"]')).toHaveCount(pressed);
    }
  });
});
