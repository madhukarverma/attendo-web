import type { HomeLayout } from '@attendo/db';
import { storedCopy } from './stored-copy';

// Which cards Home has, and in what order (HOME-F-002), on this device. The student's layout lives
// in their `user_preferences` row, which syncs. The device database answers only after the page has
// painted, so this keeps a copy in localStorage: the pre-paint script reads it, and a card that the
// student has hidden never shows for a moment, nor does one jump to its place.

const HOME_KEY = 'attendo-home';

const stored = storedCopy(HOME_KEY);
export const storedHomeText = stored.read;
export const subscribeHome = stored.subscribe;

/** The stored layout; null while this device doesn't know it, or can't read it. */
export function parseHomeLayout(text: string): HomeLayout | null {
  try {
    const { order, hidden } = JSON.parse(text) as Partial<HomeLayout>;
    return Array.isArray(order) && Array.isArray(hidden) ? { order, hidden } : null;
  } catch {
    return null;
  }
}

/** Its part of the pre-paint script, in the characters that PREPAINT_SCRIPT may have. */
export const HOME_PREPAINT =
  'try{var s=document.documentElement.style,' +
  `h=JSON.parse(localStorage.getItem(\`${HOME_KEY}\`));` +
  'h.order.forEach(function(c,i){' +
  's.setProperty(`--home-`+c,h.hidden.includes(c)?`none`:`block`);' +
  's.setProperty(`--home-`+c+`-place`,i)' +
  '})}catch(e){}';

/** A card's style in the page's HTML: as the script found the layout, or as `unknown` without. */
export function prepaintStyle(card: string, unknown: 'block' | 'none') {
  return { display: `var(--home-${card}, ${unknown})`, order: `var(--home-${card}-place, 0)` };
}

/** How many of this page's own changes are on their way to the row. */
let saving = 0;

/**
 * "Edit Home": in force at once, then saved to the student's row, which goes to their other devices.
 * Refused when the row couldn't be saved.
 */
export async function saveHomeLayout(userId: string, layout: HomeLayout): Promise<void> {
  saving += 1;
  stored.write(JSON.stringify(layout));
  try {
    const { savePreferences } = await import('./device-preferences');
    await savePreferences(userId, { home_layout: layout });
  } finally {
    saving -= 1;
  }
}

/**
 * The row changed (a pull, another tab): the copy follows it. Null while nothing of it has reached
 * this device: then the copy knows nothing either.
 */
export function mirrorHomeLayout(layout: HomeLayout | null): void {
  // Of two quick changes the first arrives in the row while the second already shows.
  if (saving > 0) return;
  const next = layout === null ? null : JSON.stringify(layout);
  if ((next ?? '') !== stored.read()) stored.write(next);
}

/** Sign-out (4.4.9). */
export function forgetHomeLayout(): void {
  stored.write(null);
}
