import type { Point } from './finger';

// How a swiped card moves (spec 8.4, 9.8), as pure rules; swipe-stack.tsx gives them the finger and
// Motion's values. Places count in the card's own widths and heights, so they hold at any size.

export type SwipeDirection = 'right' | 'left' | 'down' | 'up';

const clamp = (value: number, most: number) => Math.max(-most, Math.min(most, value));

/** MOT-U-003: a card turns with how far across it is, by 14° once its middle is at its own edge. */
export function tilt(x: number): number {
  return clamp(x / 0.5, 1) * 14;
}

/** MOT-U-004: how long a card that a finger picks up leans the other way first, in px. */
export const LEANS_BACK_FOR = 8;

/** By how much, up to 2°. */
export function leanBack(px: number): number {
  return Math.abs(px) < LEANS_BACK_FOR ? -2 * Math.sin((Math.PI * px) / LEANS_BACK_FOR) : 0;
}

/** Where a card is that has gone: over the edge of a phone, and off its line, for it flew an arc. */
export const GONE: Readonly<Record<SwipeDirection, Readonly<Point>>> = {
  right: { x: 1.2, y: 0.2 },
  left: { x: -1.2, y: 0.2 },
  down: { x: -0.2, y: 1.2 },
  up: { x: 0.2, y: -1.2 },
};

/** A place or a speed as the way off sees it: along it, and across. */
export interface OnTheWay {
  along: number;
  across: number;
}

/**
 * MOT-U-003: a card flies off as a ball would: on in the way it was going (up to 45°), and bending
 * towards its end. Gives how far off its line it is at each place along it.
 */
export function arc(from: OnTheWay, speed: OnTheWay, to: OnTheWay): (along: number) => number {
  const length = to.along - from.along;
  // From rest, or sent back the way it came, it sets off straight along.
  const straight = speed.along * length > 0 ? clamp(speed.across / speed.along, 1) * length : 0;
  const bend = to.across - from.across - straight;
  return (along) => {
    // A spring goes a little too far at its end, and may start a little backwards.
    const share = Math.min(1, Math.max(0, (along - from.along) / length));
    return from.across + (straight + bend * share) * share;
  };
}
