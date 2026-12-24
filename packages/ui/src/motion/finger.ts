import { animateSingleValue, type MotionValue } from 'motion/react';
import { useCallback, useRef, type PointerEvent } from 'react';
import type { MotionTokens, SpringToken, TimedToken } from './modes';

// A finger, or the mouse, that takes hold of an element, moves it and lets go (9.8): the sheet of
// 9.6 and the cards of 8.4. Where the element goes then is its own affair.

/** A place, a way or a speed; right and down are above 0. */
export interface Point {
  x: number;
  y: number;
}

/** Where a finger was on the page, and when (its event's `timeStamp`, in ms). */
export interface FingerPoint extends Point {
  time: number;
}

/** What counts, in ms: over this long one uneven event can't fake a flick or hide one, and a
 * finger that rests before it lifts throws nothing. */
const LAST_MOMENTS = 100;

/** Its speed as it lets go, per second. */
export function fingerSpeed(path: readonly FingerPoint[], now: number): Point {
  const recent = path.filter(({ time }) => now - time < LAST_MOMENTS);
  const from = recent[0];
  const to = recent.at(-1);
  if (!from || !to || now <= from.time) return { x: 0, y: 0 };
  const seconds = (now - from.time) / 1000;
  return { x: (to.x - from.x) / seconds, y: (to.y - from.y) / seconds };
}

export interface FingerActions<Held> {
  /** It takes hold. What this gives goes to the other two; with null it holds nothing. */
  hold: (event: PointerEvent<HTMLElement>) => Held | null;
  /** It has come this far since, in px. */
  drag: (held: Held, by: Point) => void;
  /** It lets go there, at a speed in px per second. Not `lifted`: the browser has taken it over. */
  letGo: (held: Held, by: Point, speed: Point, lifted: boolean) => void;
}

const placeOf = ({ clientX, clientY, timeStamp }: PointerEvent): FingerPoint => ({
  x: clientX,
  y: clientY,
  time: timeStamp,
});

const between = (from: Point, to: Point): Point => ({ x: to.x - from.x, y: to.y - from.y });

/** One finger, or the mouse's main button, on the element that takes `handlers`. */
export function useFinger<Held>({ hold, drag, letGo }: FingerActions<Held>) {
  const finger = useRef<{ id: number; start: Point; path: FingerPoint[]; held: Held }>(null);
  const end = (event: PointerEvent) => {
    if (finger.current?.id !== event.pointerId) return;
    const { start, path, held } = finger.current;
    finger.current = null;
    const speed = fingerSpeed(path, event.timeStamp);
    letGo(held, between(start, placeOf(event)), speed, event.type === 'pointerup');
  };
  return {
    handlers: {
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        if (!event.isPrimary || event.button !== 0) return;
        const held = hold(event);
        if (held === null) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        const start = placeOf(event);
        finger.current = { id: event.pointerId, start, path: [start], held };
      },
      onPointerMove: (event: PointerEvent) => {
        if (finger.current?.id !== event.pointerId) return;
        // The mouse's button went up where the page didn't hear of it, over the browser's own menu.
        if (event.buttons === 0) {
          end(event);
          return;
        }
        const { start, path, held } = finger.current;
        const now = placeOf(event);
        path.push(now);
        drag(held, between(start, now));
      },
      onPointerUp: end,
      onPointerCancel: end,
    },
    /** Lets go of the element without a word: it has been taken from under the finger. */
    drop: useCallback(() => {
      finger.current = null;
    }, []),
  };
}

/** Sets a value off at the finger's speed: its own, from its last two frames, is a rough guess. */
export function setOff(value: MotionValue<number>, speed: number): void {
  value.setWithVelocity(value.get() - speed / 100, value.get(), 10);
}

/** Moves a value on from where it is, at the speed it has; in None mode it is there at once. */
export function moveTo(
  value: MotionValue<number>,
  target: number,
  by: SpringToken | TimedToken,
  { enabled }: MotionTokens,
): void {
  if (!enabled) value.jump(target);
  else if (value.get() !== target || value.isAnimating()) animateSingleValue(value, target, by);
}
