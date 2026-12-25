// Small pure helpers the components share, kept here so the unit tests (and the 80% gate) cover
// them.

/** Joins class names, dropping empty ones. */
export function cx(...names: (string | false | null | undefined)[]): string {
  return names.filter(Boolean).join(' ');
}

/** What a drawing tells a screen reader: an image named by its label, or nothing when it decorates. */
export function drawingAria(label: string | undefined) {
  return label === undefined
    ? ({ 'aria-hidden': true } as const)
    : ({ role: 'img', 'aria-label': label } as const);
}

/** An error as features show it (`.claude/rules/features.md`): "{message} ({CODE})". */
export function messageWithCode(message: string, code?: string): string {
  return code === undefined ? message : `${message} (${code})`;
}

/**
 * True when `href` is the page shown or one of its children, so the navigation item stays
 * selected inside a section: /app/stats/dsa keeps Stats. /app itself matches only exactly,
 * or Home would stay selected everywhere.
 */
export function isCurrentPath(href: string, pathname: string, exact = false): boolean {
  const clean = (path: string) => (path.length > 1 ? path.replace(/\/+$/, '') : path);
  const target = clean(href);
  const current = clean(pathname);
  if (exact) return current === target;
  return current === target || current.startsWith(`${target}/`);
}

export type DotState = 'done' | 'current' | 'todo';

/** The state of each step dot, with `current` counted from 1 and clamped to the steps. */
export function dotStates(count: number, current: number): DotState[] {
  const steps = Math.max(0, Math.floor(count));
  const at = Math.min(Math.max(Math.floor(current), 1), steps);
  return Array.from({ length: steps }, (_, index) => {
    if (index + 1 < at) return 'done';
    return index + 1 === at ? 'current' : 'todo';
  });
}
