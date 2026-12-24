// ATT-F-020: Swipe mode's rules, as pure functions: which mark a drag, a flick or a key makes. The
// card itself, with its finger and its flight, is the kit's (packages/ui, swipe-stack.tsx).
import { EPSILON, type Mark } from './summary';

/** Where a card goes: right and left across, down and up. */
export type SwipeDirection = 'right' | 'left' | 'down' | 'up';

/** The mark each direction makes (8.4). */
export const SWIPE_MARKS: Readonly<Record<SwipeDirection, Readonly<Mark>>> = {
  right: { status: 'present', sessions: 1 },
  left: { status: 'absent', sessions: 1 },
  down: { status: 'cancelled', sessions: 1 },
  up: { status: 'present', sessions: 2 },
};

/** The way a card with this mark has gone, however it was marked: an undo brings it back from there. */
export function swipedBy({ status, sessions }: Mark): SwipeDirection {
  if (status === 'absent') return 'left';
  if (status === 'cancelled') return 'down';
  return sessions === 2 ? 'up' : 'right';
}

/** In a card's own size: `x` counts in its widths and `y` in its heights, right and down above 0. */
export interface SwipeVector {
  x: number;
  y: number;
}

export interface SwipeLean {
  direction: SwipeDirection;
  /** 0 in its place; from 1 on, letting go of it there marks. */
  progress: number;
}

/** How far a card goes before it marks: this much of its width across, of its height up or down. */
const FAR_ENOUGH: SwipeVector = { x: 0.28, y: 0.2 };

/**
 * Which way a card that is this far from its place leans: the way it has gone further in pixels, as
 * the eye sees it (Stage 2 clarification i). `shape` is the card's height over its width, since a
 * small phone's card is low: there 20% of its height is a third of 28% of its width.
 */
export function swipeLean({ x, y }: SwipeVector, shape: number): SwipeLean {
  return Math.abs(x) >= Math.abs(y) * shape
    ? { direction: x < 0 ? 'left' : 'right', progress: Math.abs(x) / FAR_ENOUGH.x }
    : { direction: y < 0 ? 'up' : 'down', progress: Math.abs(y) / FAR_ENOUGH.y };
}

/** How long a card would go on at its speed, in seconds: where that ends counts too. */
const CARRIES_ON = 0.15;

const BACK: Readonly<Record<SwipeDirection, SwipeDirection>> = {
  right: 'left',
  left: 'right',
  down: 'up',
  up: 'down',
};

const isFarEnough = ({ progress }: SwipeLean) => progress + EPSILON >= 1;

/**
 * Where a card goes that a finger lets go of, at this speed (per second); null for back to its
 * place. The end that its speed would carry it to decides (Stage 2 clarification i): the way that
 * leans, once it or the drag towards the same side is far enough. A flick back means "no", wherever
 * it would end.
 */
export function swipeCommit(
  at: SwipeVector,
  speed: SwipeVector,
  shape: number,
): SwipeDirection | null {
  const flick = { x: speed.x * CARRIES_ON, y: speed.y * CARRIES_ON };
  const drag = swipeLean(at, shape);
  const flicked = swipeLean(flick, shape);
  if (flicked.direction === BACK[drag.direction] && isFarEnough(flicked)) return null;
  const end = swipeLean({ x: at.x + flick.x, y: at.y + flick.y }, shape);
  const isThere = isFarEnough(end) || (end.direction === drag.direction && isFarEnough(drag));
  return isThere ? end.direction : null;
}

/** A key that is pressed, with the ones held down beside it. */
export interface SwipeKey {
  key: string;
  /** Held down, it comes again and again: one press marks one subject. */
  repeat: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
}

const ARROWS: ReadonlyMap<string, SwipeDirection> = new Map([
  ['ArrowRight', 'right'],
  ['ArrowLeft', 'left'],
  ['ArrowDown', 'down'],
  ['ArrowUp', 'up'],
]);

/**
 * What a key does: an arrow swipes the card its way, and Ctrl+Z or ⌘Z undoes. With any other key
 * held down it is the browser's own: Alt and the left arrow go back a page.
 */
export function swipeKeyAction(pressed: SwipeKey): SwipeDirection | 'undo' | null {
  if (pressed.repeat || pressed.altKey || pressed.shiftKey) return null;
  if (pressed.ctrlKey || pressed.metaKey) {
    return pressed.key.toLowerCase() === 'z' ? 'undo' : null;
  }
  return ARROWS.get(pressed.key) ?? null;
}
