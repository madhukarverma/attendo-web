import { expect, test, type Page } from '@playwright/test';
import { contrastRatio, relativeLuminance, type Rgb } from '../src/color/oklch';
import { open, PHONE } from './story';

// The timetable's week, the calendar's month and what both and the strip of days show of a day
// (8.4, 8.5): the keyboard, what a finger can press, words that always fit, and the contrast of
// every tint as the browser draws it. Their looks are stories.spec.ts's.

const focused = (page: Page) => page.evaluate(() => document.activeElement?.ariaLabel);

test.describe('CAL-F-001 the month from the keyboard', () => {
  const month = (page: Page, name: string) => page.getByRole('grid', { name });

  /** Presses each key and says which day has the focus after it. */
  async function walk(page: Page, keys: readonly string[]) {
    const days = [];
    for (const key of keys) {
      await page.keyboard.press(key);
      days.push(await focused(page));
    }
    return days;
  }

  test('A11Y-N-001 one Tab reaches the chosen day, and the next one leaves the month', async ({
    page,
  }) => {
    await open(page, 'components-monthgrid--six-weeks');
    await page.getByRole('button', { name: 'Before' }).focus();
    expect(await walk(page, ['Tab'])).toEqual(['Wed, 26 August, Milad-un-Nabi']);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Next month' })).toBeFocused();
    // It says which day is chosen, and which is today.
    const chosen = month(page, 'August 2026').getByRole('gridcell', { selected: true });
    await expect(chosen).toHaveText('26');
    await expect(page.locator('[aria-current="date"]')).toHaveAccessibleName('Wed, 19 August');
  });

  test('CAL-F-001 the arrows go by a day and a week, Home and End to the ends of the week', async ({
    page,
  }) => {
    await open(page, 'components-monthgrid--six-weeks');
    await page.getByRole('button', { name: /^Wed, 19 August/ }).focus();
    expect(
      await walk(page, ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End']),
    ).toEqual([
      'Thu, 20 August',
      'Thu, 27 August',
      'Wed, 26 August, Milad-un-Nabi',
      'Wed, 19 August',
      'Mon, 17 August',
      'Sun, 23 August',
    ]);
    // Only the days of the month: its first week starts on a Saturday, its last ends on a Monday.
    await page.getByRole('button', { name: 'Sun, 2 August' }).focus();
    expect(await walk(page, ['Home'])).toEqual(['Sat, 1 August']);
    await page.getByRole('button', { name: 'Mon, 31 August' }).focus();
    expect(await walk(page, ['End'])).toEqual(['Mon, 31 August']);
    // Walking chooses nothing; Enter and Space do.
    await expect(page.getByText('2026-08-26 chosen')).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.getByText('2026-08-31 chosen')).toBeVisible();
    await walk(page, ['ArrowUp', 'Space']);
    await expect(page.getByText('2026-08-24 chosen')).toBeVisible();
  });

  test('CAL-F-001 a step past the end turns the month and lands on its own day', async ({
    page,
  }) => {
    await open(page, 'components-monthgrid--six-weeks');
    await page.getByRole('button', { name: 'Mon, 31 August' }).focus();
    expect(await walk(page, ['ArrowRight'])).toEqual(['Tue, 1 September']);
    await expect(month(page, 'September 2026')).toBeVisible();
    expect(await walk(page, ['ArrowLeft', 'ArrowDown', 'ArrowUp'])).toEqual([
      'Mon, 31 August',
      'Mon, 7 September',
      'Mon, 31 August',
    ]);
    // The same day of the month, or its last.
    expect(await walk(page, ['PageDown', 'PageDown', 'PageUp', 'PageUp'])).toEqual([
      'Wed, 30 September',
      'Fri, 30 October',
      'Wed, 30 September',
      'Sun, 30 August, Department fest',
    ]);
    await expect(month(page, 'August 2026')).toBeVisible();
  });
});

test.describe('9.9 what a finger presses', () => {
  /** The smallest width and height that `elementFromPoint` gives to one of these, from its middle
   * out: its real hit area, whatever is drawn. */
  function hitAreas(page: Page, selector: string) {
    return page.evaluate((wanted) => {
      const reach = (element: Element, x: number, y: number, dx: number, dy: number) => {
        let steps = 0;
        while (
          document.elementFromPoint(x + dx * steps, y + dy * steps)?.closest(wanted) === element
        )
          steps += 1;
        return steps;
      };
      const sizes = [...document.querySelectorAll(wanted)]
        .filter((element) => element.checkVisibility())
        .map((element) => {
          const { x, y, width, height } = element.getBoundingClientRect();
          const [cx, cy] = [Math.floor(x + width / 2) + 0.5, Math.floor(y + height / 2) + 0.5];
          return {
            width: reach(element, cx, cy, 1, 0) + reach(element, cx, cy, -1, 0) - 1,
            height: reach(element, cx, cy, 0, 1) + reach(element, cx, cy, 0, -1) - 1,
          };
        });
      return {
        count: sizes.length,
        width: Math.min(...sizes.map(({ width }) => width)),
        height: Math.min(...sizes.map(({ height }) => height)),
      };
    }, selector);
  }

  test('A11Y-N-001 every day, class and choice of a day is at least 44 px on a phone', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await open(page, 'components-monthgrid--six-weeks');
    const days = await hitAreas(page, '.ui-month__day');
    expect(days.count).toBe(31);
    expect(Math.min(days.width, days.height)).toBeGreaterThanOrEqual(44);

    // Its 15-minute class is as high as its words.
    await open(page, 'components-weekgrid--long-names');
    const classes = await hitAreas(page, '.ui-week__class');
    expect(classes.count).toBe(2);
    expect(Math.min(classes.width, classes.height)).toBeGreaterThanOrEqual(44);

    await open(page, 'components-weekgrid--saturday-and-overlap');
    const choices = await hitAreas(page, '.ui-segmented__segment');
    expect(choices.count).toBe(6);
    expect(Math.min(choices.width, choices.height)).toBeGreaterThanOrEqual(44);
  });
});

test.describe('TT-F-001 the week', () => {
  test('TT-F-001 a phone shows one day, and the switch above it another', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await open(page, 'components-weekgrid--ordinary-week');
    const classes = page.getByRole('listitem');
    await expect(classes).toHaveCount(3);
    await expect(page.getByRole('radio', { name: 'Tue' })).toHaveAttribute('aria-current', 'date');
    await expect(page.locator('[aria-current]:visible')).toHaveCount(1);
    await page.getByRole('radio', { name: 'Mon' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(classes).toHaveText([
      'OS 9:20 AM to 10:10 AM B202',
      'DSA lab 1:30 PM to 4:00 PM Computer Centre',
    ]);
    await page.getByRole('button', { name: /^DSA lab/ }).click();
    await expect(page.getByText('Pressed: 2-1')).toBeVisible();
    await page.getByRole('radiogroup').getByText('Wed').click();
    await expect(classes).toHaveCount(0);
    await expect(page.getByText('No classes')).toBeVisible();
  });

  test('TT-F-001 from 640 px every day has its column, and the switch is gone', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 640, height: 800 });
    await open(page, 'components-weekgrid--saturday-and-overlap');
    await expect(page.getByRole('radiogroup')).toHaveCount(0);
    const names = page.getByRole('heading', { level: 2 });
    await expect(names).toHaveText(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    await expect(names.first()).toHaveAccessibleName('Monday');
    await expect(page.getByRole('heading', { name: 'Saturday' })).toHaveAttribute(
      'aria-current',
      'date',
    );
    await expect(page.locator('[aria-current]:visible')).toHaveCount(1);
    await expect(page.getByRole('listitem')).toHaveCount(8);
  });

  test('TT-F-001 a class is level with its hour in every column, also where long words make a row higher', async ({
    page,
  }) => {
    for (const [story, count] of [
      ['ordinary-week', 1],
      ['long-names', 3],
    ] as const) {
      await open(page, `components-weekgrid--${story}`);
      /** How far each class that starts on the hour is from that hour's line. */
      const off = await page.evaluate(() => {
        const lines = new Map(
          [...document.querySelectorAll('.ui-week__hour')].map((hour) => [
            hour.textContent.replace(' ', ':00 '),
            hour.getBoundingClientRect().top,
          ]),
        );
        return [...document.querySelectorAll('.ui-week__classes > li')].flatMap((item) => {
          const line = lines.get(/\d+:\d+ [AP]M/.exec(item.textContent)?.[0] ?? '');
          return line === undefined ? [] : [item.getBoundingClientRect().top - line];
        });
      });
      expect(off, story).toEqual(Array.from({ length: count }, () => 0));
    }
  });

  test('WCAG 1.4.4 its words fit at twice the text size, on a phone and side by side', async ({
    page,
  }) => {
    for (const width of [320, 640, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      for (const story of ['long-names', 'saturday-and-overlap']) {
        await open(page, `components-weekgrid--${story}`);
        await page.evaluate(() => {
          document.documentElement.style.fontSize = '200%';
        });
        const cut = await page
          .locator('.ui-week__class:visible')
          .evaluateAll((all) =>
            all
              .filter(
                (item) =>
                  item.scrollHeight > item.clientHeight || item.scrollWidth > item.clientWidth,
              )
              .map(({ textContent }) => textContent),
          );
        expect(cut, `${story} at ${String(width)} px`).toEqual([]);
        const [hours, day] = await page.evaluate(() => {
          const words = document.createRange();
          const ends = [...document.querySelectorAll('.ui-week__hour')].map((hour) => {
            words.selectNodeContents(hour);
            return words.getBoundingClientRect().right;
          });
          const first = document.querySelector('.ui-week__day--shown')?.getBoundingClientRect();
          return [Math.max(...ends), first?.left ?? 0] as const;
        });
        expect(hours, `the hours of ${story} at ${String(width)} px`).toBeLessThanOrEqual(day);
      }
    }
  });

  test('5.4 classes that overlap stand side by side, with room for their words', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 800 });
    await open(page, 'components-weekgrid--saturday-and-overlap');
    const place = async (name: string) => {
      const found = await page.getByRole('button', { name }).boundingBox();
      if (found === null) throw new Error(`${name} is not on the page`);
      return found;
    };
    const dsa = await place('DSA 9:00 AM to 11:00 AM');
    const dbms = await place('DBMS 10:00 AM to 11:30 AM');
    const maths = await place('Maths 11:30 AM');
    const alone = await place('DBMS 10:00 AM to 10:50 AM');
    expect(dbms.x).toBeGreaterThanOrEqual(dsa.x + dsa.width);
    expect(dbms.y).toBeLessThan(dsa.y + dsa.height);
    expect(Math.abs(dsa.width - alone.width)).toBeLessThanOrEqual(4);
    // What overlaps nothing has the day's whole width.
    expect(maths.x).toBe(dsa.x);
    expect(maths.x + maths.width).toBeCloseTo(dbms.x + dbms.width, 0);
  });
});

test.describe('A11Y-N-002 9.2 the contrast of every tint', () => {
  /** Each element's colour and what lies behind it, as the browser paints them. */
  async function lowest(page: Page, selector: string) {
    const painted = await page.locator(selector).evaluateAll((all) => {
      const context = document.createElement('canvas').getContext('2d', {
        willReadFrequently: true,
      });
      if (context === null) throw new Error('No canvas');
      const paint = (colors: string[]) => {
        context.clearRect(0, 0, 1, 1);
        for (const color of colors) {
          context.fillStyle = color;
          context.fillRect(0, 0, 1, 1);
        }
        return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
      };
      return all.map((element) => {
        const behind: string[] = [];
        for (let at: Element | null = element; at; at = at.parentElement) {
          behind.unshift(getComputedStyle(at).backgroundColor);
        }
        return {
          what: `${element.getAttribute('class') ?? ''} "${element.textContent}" on ${element.parentElement?.className ?? ''}`,
          front: paint([...behind, getComputedStyle(element).color]),
          back: paint(behind),
        };
      });
    });
    const luminance = (channels: number[]) =>
      relativeLuminance(channels.map((channel) => channel / 255) as unknown as Rgb);
    const ratios = painted.map(({ what, front, back }) => ({
      what,
      ratio: contrastRatio(luminance(front), luminance(back)),
    }));
    expect(ratios.length).toBeGreaterThan(0);
    return ratios.reduce((least, one) => (one.ratio < least.ratio ? one : least));
  }

  for (const theme of ['light', 'dark'] as const) {
    test(`A11Y-N-002 in ${theme}: words at 4.5:1 or more, marks at 3:1`, async ({ page }) => {
      const words: [story: string, selector: string][] = [
        ['daykind--marks-on-tints', '.ui-day-tint'],
        ['daykind--legend-of-kinds', '.ui-day-chip'],
        ['monthgrid--six-weeks', '.ui-month__day'],
        ['monthgrid--today-chosen', '.ui-month__day'],
        ['monthgrid--exam-week', '.ui-month__day'],
        ['weekgrid--subject-colours', '.ui-week__class > *'],
        ['weekgrid--subject-colours', '.ui-week__hour'],
      ];
      for (const [story, selector] of words) {
        await open(page, `components-${story}`, theme);
        const { what, ratio } = await lowest(page, selector);
        expect(ratio, what).toBeGreaterThanOrEqual(4.5);
      }
      // Every kind's mark on its own tint, and on every other: a day can have several.
      for (const story of ['daykind--marks-on-tints', 'monthgrid--six-weeks']) {
        await open(page, `components-${story}`, theme);
        const { what, ratio } = await lowest(page, '.ui-day-mark');
        expect(ratio, what).toBeGreaterThanOrEqual(3);
      }
    });
  }
});
