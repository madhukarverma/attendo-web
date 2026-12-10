// ATT-F-020: swipe mode. Pure rules for which mark a drag, a flick or a key commits; the feature
// hook only reads pointer values and calls these.
import type { Mark } from './marking';
import { EPSILON } from './summary';

/** Right = present, left = absent, down = no class, up = present ×2. */
export type SwipeDirection = 'right' | 'left' | 'down' | 'up';

export const SWIPE_RULES = {
  /** A horizontal drag commits past 28% of the card's width. */
  horizontalCommitPercent: 28,
  /** A vertical drag commits past 20% of the card's height. */
  verticalCommitPercent: 20,
  /** Projected end position = position + velocity × 0.15 s. */
  projectionSeconds: 0.15,
} as const;

const MARK_FOR: Record<SwipeDirection, Mark> = {
  right: { status: 'present', sessions: 1 },
  left: { status: 'absent', sessions: 1 },
  down: { status: 'cancelled', sessions: 1 },
  up: { status: 'present', sessions: 2 },
};

/** The mark a swipe in this direction sets. */
export function markForSwipe(direction: SwipeDirection): Mark {
  return { ...MARK_FOR[direction] };
}

export interface SwipeGesture {
  /** Offset from the start, in px. Right and down are positive. */
  dx: number;
  dy: number;
  /** Release velocity, in px per second. */
  vx: number;
  vy: number;
  /** The card's size, in px. */
  width: number;
  height: number;
}

interface Progress {
  direction: SwipeDirection;
  /** 1 means the commit threshold; above 1 is past it. */
  progress: number;
}

function progressAt(x: number, y: number, width: number, height: number): Progress | null {
  // Percent arithmetic keeps whole-pixel thresholds exact (300 × 0.28 is 84.00000000000001).
  const horizontal =
    width > 0 ? (Math.abs(x) * 100) / (width * SWIPE_RULES.horizontalCommitPercent) : 0;
  const vertical =
    height > 0 ? (Math.abs(y) * 100) / (height * SWIPE_RULES.verticalCommitPercent) : 0;
  if (horizontal === 0 && vertical === 0) return null;
  if (horizontal >= vertical) {
    return { direction: x > 0 ? 'right' : 'left', progress: horizontal };
  }
  return { direction: y > 0 ? 'down' : 'up', progress: vertical };
}

/**
 * While dragging: the direction the card leans to and how far towards the commit threshold it
 * is, from 0 to 1. The stamp ("PRESENT", "ABSENT", "NO CLASS", "PRESENT ×2") fades in with it.
 */
export function swipePreview(
  gesture: Pick<SwipeGesture, 'dx' | 'dy' | 'width' | 'height'>,
): Progress | null {
  const current = progressAt(gesture.dx, gesture.dy, gesture.width, gesture.height);
  return current && { direction: current.direction, progress: Math.min(1, current.progress) };
}

/**
 * On release: commits when the drag, or its projected end position, passes the threshold. The
 * projected position decides the direction when it passes (a flick carries intent); otherwise the
 * drag position does. Null means the card springs back.
 */
export function swipeCommit(gesture: SwipeGesture): SwipeDirection | null {
  const projected = progressAt(
    gesture.dx + gesture.vx * SWIPE_RULES.projectionSeconds,
    gesture.dy + gesture.vy * SWIPE_RULES.projectionSeconds,
    gesture.width,
    gesture.height,
  );
  if (projected && projected.progress + EPSILON >= 1) return projected.direction;
  const dragged = progressAt(gesture.dx, gesture.dy, gesture.width, gesture.height);
  if (dragged && dragged.progress + EPSILON >= 1) return dragged.direction;
  return null;
}

export type SwipeKeyAction = SwipeDirection | 'undo';

export interface SwipeKey {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
}

/** Keyboard: ← absent, → present, ↓ no class, ↑ ×2, Ctrl/⌘+Z undo. */
export function swipeKeyAction(event: SwipeKey): SwipeKeyAction | null {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') return 'undo';
  if (event.ctrlKey || event.metaKey) return null;
  switch (event.key) {
    case 'ArrowRight':
      return 'right';
    case 'ArrowLeft':
      return 'left';
    case 'ArrowDown':
      return 'down';
    case 'ArrowUp':
      return 'up';
    default:
      return null;
  }
}
