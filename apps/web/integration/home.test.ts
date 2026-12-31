// @vitest-environment jsdom
import { cardsInOrder, moveCard, showCard } from '@attendo/core';
import { userPreferencesDefaults, type HomeLayout } from '@attendo/db';
import { openSyncDatabase } from '@attendo/sync';
import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { runPrepaint } from '../src/test/prepaint';
import { offline, syncAll, type Device } from './device';
import { studentWithPage } from './page';
import { onboardedStudent, signIn } from './student';

// Which cards Home has (spec 8.3, HOME-F-002), from "Edit Home" on one device to Home on the
// student's others: the row, the copy that the pre-paint script reads, and what the page shows
// meanwhile. The cards and the sheet themselves are home-cards.test.tsx's, edit-home.test.tsx's and
// e2e/home.spec.ts's.

type Page = Awaited<ReturnType<typeof studentWithPage>>['page'];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  document.documentElement.removeAttribute('style');
});

/** The cards that exist; the layout also names those of later stages. */
const CARDS = ['attendance', 'next_class', 'exams'] as const;
const FIRST = userPreferencesDefaults().home_layout;

/** A layout in words: "attendance, next_class", without what is hidden. */
function cardsOf(layout: HomeLayout): string {
  return cardsInOrder(layout, CARDS)
    .filter((card) => !layout.hidden.includes(card))
    .join(', ');
}

/** Opens Home: the cards each time they change, or that this device doesn't know them yet. */
function home(page: Page): string[] {
  return page.show(() => {
    const layout = page.useHomeLayout();
    return layout === null || layout === 'unknown' ? String(layout) : cardsOf(layout);
  });
}

/** What the pre-paint script makes of their next visit, before anything of the app has loaded. */
function firstPaint({ userId }: Device): string {
  const { style } = document.documentElement;
  style.cssText = '';
  runPrepaint(userId);
  const said = (card: string) => style.getPropertyValue(`--home-${card}`);
  return CARDS.filter((card) => said(card) === 'block')
    .sort((a, b) => Number(said(`${a}-place`)) - Number(said(`${b}-place`)))
    .join(', ');
}

type Preferences = ReturnType<typeof userPreferencesDefaults>;

/** On their other device the student has chosen these cards, and a dark theme. */
async function choose(
  device: Device,
  home_layout: HomeLayout,
  more: Partial<Preferences> = {},
): Promise<void> {
  const { userId: id, engine } = device;
  const row = { ...userPreferencesDefaults(), id, user_id: id, deleted_at: null };
  await engine.save('user_preferences', { ...row, theme: 'dark', home_layout, ...more });
  await syncAll(device);
}

/** The page has opened its database, which has nothing yet. */
async function opened({ userId }: Device): Promise<void> {
  const { name } = openSyncDatabase(userId);
  await expect
    .poll(async () => (await indexedDB.databases()).map((database) => database.name))
    .toContain(name);
}

/** The student's preferences as their other device has them, once it has synced. */
async function elsewhere(device: Device) {
  await device.engine.sync();
  return device.db.user_preferences.get(device.userId);
}

describe('8.3 "Edit Home" and the student’s other devices', () => {
  test('HOME-F-002 a card hidden on one is hidden on the other, before its first paint', async () => {
    const { device, page } = await studentWithPage();
    const said = home(page);
    await expect.poll(() => said).toEqual(['unknown', 'attendance, next_class, exams']);

    await page.saveHomeLayout(device.userId, showCard(FIRST, 'exams', false));
    expect(firstPaint(device)).toBe('attendance, next_class');
    await expect
      .poll(async () => (await elsewhere(device))?.home_layout)
      .toEqual({ ...FIRST, hidden: ['exams'] });

    // The other way round: there the student moves a card, and shows the hidden one again.
    const row = await elsewhere(device);
    if (!row) throw new Error('No row.');
    const moved = moveCard(showCard(row.home_layout, 'exams', true), CARDS, 'exams', 'up');
    await device.engine.save('user_preferences', { ...row, home_layout: moved });
    await syncAll(device);
    window.dispatchEvent(new Event('focus'));
    await expect.poll(() => said.at(-1)).toBe('attendance, exams, next_class');
    expect(firstPaint(device)).toBe('attendance, exams, next_class');
    // Nothing but the student's own changes ever showed.
    expect(said.slice(2)).toEqual(['attendance, next_class', 'attendance, exams, next_class']);
  });

  test('HOME-F-002 HOME-U-001 a new device waits for the student’s cards, and never takes 6.6’s for them', async () => {
    const { device, page } = await studentWithPage();
    const layout = moveCard(showCard(FIRST, 'attendance', false), CARDS, 'exams', 'up');
    await choose(device, layout);
    expect(firstPaint(device)).toBe('');
    const said = home(page);
    await expect.poll(() => said).toEqual(['unknown', 'exams, next_class']);

    // A change here keeps what else the row holds.
    await page.saveHomeLayout(device.userId, showCard(layout, 'attendance', true));
    await expect
      .poll(() => elsewhere(device))
      .toMatchObject({ theme: 'dark', home_layout: { hidden: [] } });
  });

  test('HOME-F-002 4.4.9 another student on the same browser gets their own cards, and keeps them', async () => {
    const { browser, device: first, page } = await studentWithPage();
    const firsts = home(page);
    await expect.poll(() => firsts.at(-1)).toBe('attendance, next_class, exams');
    await page.saveHomeLayout(first.userId, showCard(FIRST, 'attendance', false));
    expect(firstPaint(first)).toBe('next_class, exams');

    // Their session ends without a sign-out, so this browser still has their cards.
    cleanup();
    browser.forgetCookies();
    const second = await onboardedStudent('DBMS');
    const { device } = second;
    await choose(device, showCard(FIRST, 'exams', false));
    await signIn(browser, second);
    const theirs = await browser.load(device.userId);
    expect(firstPaint(device)).toBe('');
    const said = home(theirs);
    await expect.poll(() => said).toEqual(['unknown', 'attendance, next_class']);
    expect(firstPaint(device)).toBe('attendance, next_class');
  });

  test('HOME-F-002 4.4.9 a device whose database is gone shows the cards, but "Edit Home" waits for the row', async () => {
    const { browser, device, page } = await studentWithPage();
    await choose(device, showCard(FIRST, 'exams', false));
    const before = home(page);
    await expect.poll(() => before.at(-1)).toBe('attendance, next_class');
    cleanup();
    // As after a sign-out that the server couldn't finish. Without a connection nothing comes back.
    await openSyncDatabase(device.userId).delete();
    vi.stubGlobal('fetch', offline);
    const next = await browser.load(device.userId);
    const said = next.show(() => {
      const shown = next.useHomeLayout();
      const cards = shown === null || shown === 'unknown' ? String(shown) : cardsOf(shown);
      return `${cards}; ${next.useHomeLayoutToEdit() === null ? 'as it is' : 'to edit'}`;
    });
    await opened(device);
    expect(said).toEqual(['attendance, next_class; as it is']);
    vi.unstubAllGlobals();
    window.dispatchEvent(new Event('online'));
    await expect.poll(() => said.at(-1)).toBe('attendance, next_class; to edit');
    expect(said).toHaveLength(2);
  });

  test('SET-F-010 SET-F-030 HOME-F-002 a theme picked on a new device leaves the student’s other settings as they were', async () => {
    const { device, page } = await studentWithPage();
    const hidden = showCard(FIRST, 'exams', false);
    await choose(device, hidden, { motion_mode: 'none' });
    vi.stubGlobal('fetch', offline);
    // Settings › Appearance: its controls are there once the page knows the row.
    const said = page.show(() => {
      const { theme, motion } = page.useAppearance() ?? {};
      return page.usePreferences().state === 'ready'
        ? `${String(theme)}, ${String(motion)}`
        : 'waits';
    });
    await opened(device);
    expect(said).toEqual(['waits']);
    // Nor would a change from anywhere else be taken.
    await expect(page.savePreferences(device.userId, { theme: 'light' })).rejects.toThrow('yet');
    vi.unstubAllGlobals();
    window.dispatchEvent(new Event('online'));
    await expect.poll(() => said).toEqual(['waits', 'dark, none']);

    await page.savePreferences(device.userId, { theme: 'light' });
    await expect
      .poll(() => elsewhere(device))
      .toMatchObject({ theme: 'light', motion_mode: 'none', home_layout: hidden });
  });

  test('HOME-F-002 4.4.4 quick changes without a connection show once each, and all go up', async () => {
    const { device, page } = await studentWithPage();
    const said = home(page);
    await expect.poll(() => said.at(-1)).toBe('attendance, next_class, exams');
    vi.stubGlobal('fetch', offline);
    let layout = FIRST;
    const saves = [
      (now: HomeLayout) => moveCard(now, CARDS, 'exams', 'up'),
      (now: HomeLayout) => moveCard(now, CARDS, 'exams', 'up'),
      (now: HomeLayout) => showCard(now, 'next_class', false),
    ].map((change) => {
      layout = change(layout);
      return page.saveHomeLayout(device.userId, layout);
    });
    await Promise.all(saves);
    expect(firstPaint(device)).toBe('exams, attendance');
    vi.unstubAllGlobals();
    window.dispatchEvent(new Event('online'));
    await expect.poll(async () => (await elsewhere(device))?.home_layout).toEqual(layout);
    // The row had the first change while the third was in force: it never came back.
    expect(said.at(-1)).toBe('exams, attendance');
    expect(new Set(said)).toHaveLength(said.length);
  });
});
