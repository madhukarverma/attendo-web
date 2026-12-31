import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, type Route } from '@playwright/test';

// The checks every page in 4.3 gets (A11Y-N-001, PUB-N-012): it answers at its own address with
// one h1, no console errors or warnings and no serious or critical axe issues. The tests of single
// screens go further and allow no axe issue at all.

/**
 * WebKit's notice that a page sending Cross-Origin-Opener-Policy isn't cross-origin isolated.
 * SEC-S-028 requires the header, and isolation would block Turnstile's frame, so this exact text
 * is the one warning the checks allow (ADR-0032).
 */
const WEBKIT_ISOLATION_NOTICE =
  "This document is not cross-origin isolated because the Cross-Origin-Embedder-Policy header is missing (it must be 'require-corp'). window.crossOriginIsolated is false and SharedArrayBuffer is unavailable.";

/** What Playwright says where a page of the app starts its service worker (playwright.config.ts). */
const BLOCKED_WORKER = 'Service Worker registration blocked by Playwright';

/**
 * Collects console errors and warnings, and uncaught exceptions, while a test runs: PUB-N-012
 * allows none on a public page or a main app screen, and most CSP violations are console errors
 * (SEC-S-028).
 */
export function watchConsole(page: Page): string[] {
  const problems: string[] = [];
  page.on('console', (message) => {
    const type = message.type();
    const text = message.text();
    const expected = [WEBKIT_ISOLATION_NOTICE, BLOCKED_WORKER].includes(text);
    if (type === 'error' || (type === 'warning' && !expected)) problems.push(`${type}: ${text}`);
  });
  page.on('pageerror', (error) => problems.push(`uncaught: ${error.message}`));
  return problems;
}

/** Waits until a page under /app shows what it has: sync has started and nothing loads (9.12). */
export async function appSettled(page: Page): Promise<void> {
  await expect(page.getByRole('status', { name: 'Sync status' })).not.toBeEmpty();
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
}

/** Waits until no fade or slide is under way; loops, such as a mascot's, go on. */
function transitionsEnded(page: Page): Promise<void> {
  return page.evaluate(async () => {
    const transitions = document.getAnimations().filter((one) => one instanceof CSSTransition);
    await Promise.allSettled(transitions.map(({ finished }) => finished));
  });
}

/** What the browser recorded of one kind since the page opened; nothing where it doesn't know it. */
function recorded(page: Page, kind: string): Promise<{ value: number; text: string }[]> {
  return page.evaluate(
    (kind) =>
      new Promise((resolve) => {
        if (!PerformanceObserver.supportedEntryTypes.includes(kind)) {
          resolve([]);
          return;
        }
        const observer = new PerformanceObserver((list) => {
          resolve(
            list.getEntriesByType(kind).map((entry) => ({
              value: 'value' in entry ? Number(entry.value) : 0,
              text:
                'element' in entry && entry.element instanceof Element
                  ? entry.element.textContent
                  : '',
            })),
          );
        });
        // Every page has a navigation, so an answer comes also when there is nothing of the kind.
        for (const type of [kind, 'navigation']) observer.observe({ type, buffered: true });
      }),
    kind,
  );
}

/** How much the page has jumped since it opened (CLS, PERF-N-001); 0 in WebKit, which can't say. */
export async function layoutShift(page: Page): Promise<number> {
  const shifts = await recorded(page, 'layout-shift');
  return shifts.reduce((sum, { value }) => sum + value, 0);
}

/**
 * The text of what the browser takes for the page's main content, its largest paint (LCP,
 * PERF-N-001), once nothing fades any more. Only Chromium's answer says how Lighthouse will judge the
 * page: WebKit also counts text that fades in.
 */
export async function mainContent(page: Page): Promise<string | undefined> {
  await transitionsEnded(page);
  // What the end of a fade paints is recorded a frame later. An animation takes real frames, also
  // where the test has a clock of its own.
  await page.evaluate(() => document.body.animate([], 50).finished.then(() => undefined));
  return (await recorded(page, 'largest-contentful-paint')).at(-1)?.text;
}

/** An error the page announces, by its code: Next.js's route announcer is an alert too. */
export function errorAlert(page: Page, code: string): Locator {
  return page.getByRole('alert').filter({ hasText: code });
}

/** The databases that the browser keeps for this site, by name. */
export function deviceDatabases(page: Page): Promise<(string | undefined)[]> {
  return page.evaluate(async () => (await indexedDB.databases()).map(({ name }) => name));
}

/** Answers a request as the server would; to a sync pull, that there is nothing new. */
export function answer(route: Route, json: unknown = { rows: [], max_seq: 0 }): Promise<void> {
  return route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, json });
}

/**
 * The serious and critical axe issues on the page as it is now, once no colour is on its way to
 * another: the mark buttons' fade for 100 ms (MOT-U-002), also when the theme changes.
 */
export async function seriousAxeIssues(page: Page): Promise<string[]> {
  // Next.js sends the title after the page, also in the answer to a form.
  await expect(page).toHaveTitle(/\S/u);
  await transitionsEnded(page);
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations
    .filter(({ impact }) => impact === 'serious' || impact === 'critical')
    .map(({ id, help, nodes }) => `${id}: ${help} (${String(nodes.length)})`);
}

/**
 * The key that moves focus to the next link. WebKit's Tab skips links unless the system's
 * "keyboard navigation" setting is on; Option-Tab (Alt+Tab) always includes them.
 */
export function nextKey(page: Page): string {
  return page.context().browser()?.browserType().name() === 'webkit' ? 'Alt+Tab' : 'Tab';
}

/**
 * Presses Tab `count` times and names each element that takes focus, with what is wrong with it: a
 * navigation item or button without the 9.2 ring, or part of the page that the navigation, a
 * message or the end of the screen covers (WCAG 2.4.11).
 */
export async function tabOrder(page: Page, count: number): Promise<string[]> {
  const names: string[] = [];
  for (let step = 0; step < count; step += 1) {
    await page.keyboard.press(nextKey(page));
    names.push(
      await page.evaluate(async () => {
        // WebKit scrolls to it with the next frame.
        await new Promise((drawn) => {
          requestAnimationFrame(() => requestAnimationFrame(drawn));
        });
        const focused = document.activeElement;
        if (!focused) return '';
        const name = focused.getAttribute('aria-label') ?? focused.textContent.trim();
        const ring = getComputedStyle(focused).outlineStyle !== 'none';
        if (focused.matches('.ui-nav__item, .ui-button') && !ring) return `${name} (no ring)`;
        const box = focused.getBoundingClientRect();
        const over = [...document.querySelectorAll('.ui-nav, .ui-toast')].some((one) => {
          const { left, right, top, bottom } = one.getBoundingClientRect();
          return box.left < right && box.right > left && box.top < bottom && box.bottom > top;
        });
        const covered = focused.closest('main') && (over || box.bottom > innerHeight);
        return covered ? `${name} (covered)` : name;
      }),
    );
  }
  return names;
}

/**
 * Opens `path` and checks the page: a 200 that stays at that address, one h1, no serious axe
 * issues, no console errors or warnings and nothing the CSP blocked. `ready` waits for whatever
 * the page settles first.
 */
export async function expectSoundPage(
  page: Page,
  path: string,
  ready?: (page: Page) => Promise<void>,
): Promise<void> {
  const problems = watchConsole(page);
  // A blocked `new Function` that its caller catches logs nothing, but the browser fires this.
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', ({ effectiveDirective, blockedURI }) => {
      throw new Error(`the CSP's ${effectiveDirective} blocked ${blockedURI}`);
    });
  });
  const response = await page.goto(path);
  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL(path);
  await expect(page.locator('h1')).toHaveCount(1);
  await ready?.(page);
  expect(await seriousAxeIssues(page)).toEqual([]);
  expect(problems).toEqual([]);
}
