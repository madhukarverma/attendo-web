import {
  isMotionMode,
  isThemeChoice,
  themeAttribute,
  type MotionMode,
  type ThemeChoice,
} from '@attendo/ui';

// Appearance on this device (SET-F-010, SET-F-030). The choices live in the user's
// `user_preferences` row, which syncs; this device keeps a copy in localStorage, so the pre-paint
// script can set `<html data-theme data-motion>` before the first paint (no flash of the wrong
// theme) and a reload shows the choice before the device database opens.
//
// Motion: the row always holds a mode (6.1: `apple` by default), so "Apple" in the row can't tell
// a choice from the default. A device that asks for reduced motion therefore shows None unless
// Apple was picked on that device (`appleHere`); None, once picked anywhere, wins everywhere.
// So a student who never chose gets Apple, or None under reduced motion, as SET-F-030 says.

/** The localStorage key; the pre-paint script reads it too. */
export const APPEARANCE_KEY = 'attendo-appearance';

export interface Appearance {
  theme: ThemeChoice;
  /** The motion choice in force here, or null: none, so the device decides (resolveMotionMode). */
  motion: MotionMode | null;
  /** Apple was picked on this device, so it wins over reduced motion here. */
  appleHere: boolean;
}

/** Before any choice: Match device (D3), and motion as the device asks. */
export function deviceDefault(): Appearance {
  return { theme: 'system', motion: null, appleHere: false };
}

/** The stored copy, or the default for anything missing or unreadable. */
export function parseAppearance(text: string | null): Appearance {
  if (text === null || text === '') return deviceDefault();
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return deviceDefault();
  }
  if (typeof value !== 'object' || value === null) return deviceDefault();
  const { theme, motion, appleHere } = value as Record<string, unknown>;
  return {
    theme: isThemeChoice(theme) ? theme : 'system',
    motion: isMotionMode(motion) ? motion : null,
    appleHere: appleHere === true,
  };
}

/** The motion in force on this device for the row's mode (undefined without a row). */
export function motionChoice(saved: string | undefined, appleHere: boolean): MotionMode | null {
  if (saved === 'none') return 'none';
  return appleHere ? 'apple' : null;
}

/** The appearance a `user_preferences` row gives this device. */
export function appearanceFromRow(
  row: { theme: string; motion_mode: string; deleted_at: string | null } | undefined,
  appleHere: boolean,
): Appearance {
  const live = row?.deleted_at === null ? row : undefined;
  return {
    theme: live !== undefined && isThemeChoice(live.theme) ? live.theme : 'system',
    motion: motionChoice(live?.motion_mode, appleHere),
    appleHere,
  };
}

/** Sets or removes `data-theme` and `data-motion` (tokens.css and the motion rules read them). */
export function applyAppearance({ theme, motion }: Appearance, root: HTMLElement): void {
  const attribute = themeAttribute(theme);
  if (attribute === null) delete root.dataset.theme;
  else root.dataset.theme = attribute;
  if (motion === null) delete root.dataset.motion;
  else root.dataset.motion = motion;
}

/**
 * The pre-paint script, as text: what applyAppearance does, from the stored copy, before the page
 * paints. React renders it as the script's text, unescaped only because it holds none of
 * `< > & " '` (prepaint-script.test.ts checks), so no raw HTML is needed (SEC-S-009).
 */
export const PREPAINT_SCRIPT =
  'try{var r=document.documentElement,' +
  `a=JSON.parse(localStorage.getItem(\`${APPEARANCE_KEY}\`)||\`{}\`);` +
  'if(a.theme===`light`||a.theme===`dark`)r.dataset.theme=a.theme;' +
  'if(a.motion===`apple`||a.motion===`none`)r.dataset.motion=a.motion' +
  '}catch(e){}';

// The stored copy. Every write tells this tab's listeners; other tabs hear the `storage` event.
const listeners = new Set<() => void>();

/** The stored text, '' when there is none (or storage is off), for useSyncExternalStore. */
export function storedAppearanceText(): string {
  try {
    return window.localStorage.getItem(APPEARANCE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function readAppearance(): Appearance {
  return parseAppearance(storedAppearanceText());
}

function write(next: Appearance | null): void {
  try {
    if (next === null) window.localStorage.removeItem(APPEARANCE_KEY);
    else window.localStorage.setItem(APPEARANCE_KEY, JSON.stringify(next));
  } catch {
    // Storage is off (a private window in some browsers): the choice still applies until reload.
  }
  for (const listener of listeners) listener();
}

export function subscribeAppearance(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === APPEARANCE_KEY || event.key === null) onChange();
  };
  listeners.add(onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener('storage', onStorage);
  };
}

/** Settings › Appearance: a theme, in force at once. */
export function chooseTheme(theme: ThemeChoice): void {
  write({ ...readAppearance(), theme });
}

/** Settings › Appearance: a motion mode, in force at once; Apple picked here wins here. */
export function chooseMotion(motion: MotionMode): void {
  write({ ...readAppearance(), motion, appleHere: motion === 'apple' });
}

/** The row changed (a save, a pull, another tab): the copy follows it. */
export function mirrorPreferences(
  row: { theme: string; motion_mode: string; deleted_at: string | null } | undefined,
): void {
  const next = appearanceFromRow(row, readAppearance().appleHere);
  // Unchanged: no write, so other tabs hear nothing.
  if (JSON.stringify(next) !== storedAppearanceText()) write(next);
}

/** Sign-out (4.4.9): this device forgets the user's appearance. */
export function forgetAppearance(): void {
  write(null);
}
