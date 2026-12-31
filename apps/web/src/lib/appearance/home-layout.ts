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

/** The copy says whose it is: the last student on this browser may have left without signing out. */
interface HomeCopy extends HomeLayout {
  student: string;
}

function copyOf(student: string, { order, hidden }: HomeLayout): string {
  return JSON.stringify({ student, order, hidden } satisfies HomeCopy);
}

/** The student's stored layout; null while this device doesn't know it, or can't read it. */
export function parseHomeLayout(text: string, userId: string): HomeLayout | null {
  try {
    const { student, order, hidden } = JSON.parse(text) as Partial<HomeCopy>;
    const theirs = student === userId && Array.isArray(order) && Array.isArray(hidden);
    return theirs ? { order, hidden } : null;
  } catch {
    return null;
  }
}

/** Its part of the pre-paint script, in the characters that PREPAINT_SCRIPT may have. */
export const HOME_PREPAINT =
  'try{var s=document.documentElement.style,' +
  `h=JSON.parse(localStorage.getItem(\`${HOME_KEY}\`));` +
  'if(h.student===document.currentScript.dataset.student)h.order.forEach(function(c,i){' +
  's.setProperty(`--home-`+c,h.hidden.includes(c)?`none`:`block`);' +
  's.setProperty(`--home-`+c+`-place`,i)' +
  '})}catch(e){}';

/** A card's style in the page's HTML: as the script found the layout, or as `unknown` without. */
export function prepaintStyle(card: string, unknown: 'block' | 'none') {
  return { display: `var(--home-${card}, ${unknown})`, order: `var(--home-${card}-place, 0)` };
}

/** The copy that the student's row makes; null until this page has read the row. */
let inRow: string | null = null;
/** How many of this page's own changes are on their way to the row. */
let saving = 0;

/** Whether this page has read the student's row, or heard from the server that they have none. */
export function homeRowRead(): boolean {
  return inRow !== null;
}

function followRow(): void {
  // Of two quick changes the first arrives in the row while the second already shows.
  if (saving === 0 && inRow !== null && inRow !== stored.read()) stored.write(inRow);
}

/**
 * "Edit Home": in force at once, then saved to the student's row, which goes to their other devices.
 * Refused when the row couldn't be saved: then what the row has is in force again. Only once the
 * row has been read (`homeRowRead`), since saving one that isn't there yet starts from the defaults.
 */
export async function saveHomeLayout(userId: string, layout: HomeLayout): Promise<void> {
  const copy = copyOf(userId, layout);
  saving += 1;
  stored.write(copy);
  try {
    const { savePreferences } = await import('./device-preferences');
    await savePreferences(userId, { home_layout: layout });
    inRow = copy;
  } finally {
    saving -= 1;
    followRow();
  }
}

/**
 * The row changed (a pull, another tab): the copy follows it. Null while this page can't know the
 * row: what the copy says of the student still holds, but nothing may be changed.
 */
export function mirrorHomeLayout(userId: string, layout: HomeLayout | null): void {
  const read = homeRowRead();
  inRow = layout && copyOf(userId, layout);
  followRow();
  if (homeRowRead() !== read) stored.tell();
}

/** Sign-out (4.4.9). */
export function forgetHomeLayout(): void {
  inRow = null;
  stored.write(null);
}
