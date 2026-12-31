// @vitest-environment jsdom
import { cardsInOrder, moveCard, showCard } from '@attendo/core';
import { userPreferencesDefaults, type HomeLayout } from '@attendo/db';
import { cleanup } from '@testing-library/react';
import { runInThisContext } from 'node:vm';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { PREPAINT_SCRIPT } from '../src/lib/appearance/appearance';
import { offline, syncAll, type Device } from './device';
import { studentWithPage } from './page';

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

/** What the pre-paint script makes of the next visit, before anything of the app has loaded. */
function firstPaint(): string {
  const { style } = document.documentElement;
  style.cssText = '';
  runInThisContext(PREPAINT_SCRIPT);
  const said = (card: string) => style.getPropertyValue(`--home-${card}`);
  return CARDS.filter((card) => said(card) === 'block')
    .sort((a, b) => Number(said(`${a}-place`)) - Number(said(`${b}-place`)))
    .join(', ');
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
    expect(firstPaint()).toBe('attendance, next_class');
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
    expect(firstPaint()).toBe('attendance, exams, next_class');
    // Nothing but the student's own changes ever showed.
    expect(said.slice(2)).toEqual(['attendance, next_class', 'attendance, exams, next_class']);
  });

  test('HOME-F-002 HOME-U-001 a new device never shows a card that is hidden, nor 6.6’s cards first', async () => {
    const { device, page } = await studentWithPage();
    const layout = moveCard(showCard(FIRST, 'attendance', false), CARDS, 'exams', 'up');
    await device.engine.save('user_preferences', {
      ...userPreferencesDefaults(),
      id: device.userId,
      user_id: device.userId,
      theme: 'dark',
      home_layout: layout,
      deleted_at: null,
    });
    await syncAll(device);
    expect(firstPaint()).toBe('');
    const said = home(page);
    await expect.poll(() => said).toEqual(['unknown', 'exams, next_class']);

    // A change here keeps what else the row holds.
    await page.saveHomeLayout(device.userId, showCard(layout, 'attendance', true));
    await expect
      .poll(() => elsewhere(device))
      .toMatchObject({ theme: 'dark', home_layout: { hidden: [] } });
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
    expect(firstPaint()).toBe('exams, attendance');
    vi.unstubAllGlobals();
    window.dispatchEvent(new Event('online'));
    await expect.poll(async () => (await elsewhere(device))?.home_layout).toEqual(layout);
    // The row had the first change while the third was in force: it never came back.
    expect(said.at(-1)).toBe('exams, attendance');
    expect(new Set(said)).toHaveLength(said.length);
  });
});
