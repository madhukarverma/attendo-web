'use client';
import { useMotionValue, type MotionValue } from 'motion/react';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { moveTo, setOff, useFinger, type Point } from '../motion/finger';
import { MOTION_MODES, type MotionTokens } from '../motion/modes';
import {
  arc,
  GONE,
  leanBack,
  LEANS_BACK_FOR,
  tilt,
  type SwipeDirection,
} from '../motion/swipe-card';
import { cx } from './helpers';
import { useMotionRootMode } from './motion-root';

// SwipeStack (spec 8.4): cards to swipe off a stack, one after the other. The one in front goes
// with the finger, 1:1, and the stamp of the side it leans to fades in; let go, it flies off or
// springs back, at the finger's speed (MOT-U-003, 004, 009). The next one waits behind it and grows
// into its place (MOT-U-006). The app says which side means what, when a card has come far enough,
// which card is in front and which has gone where: it can send one off, or bring one back, without
// a finger.
//
// Every card has its element all the time, so one that comes back does so from where it is, also in
// mid-flight. Motion's values move it (`transform`), and CSS transitions do the rest (ADR-0028).
// A card on its way leaves the stack's box: the page around it has to clip what is off the screen.

export type { SwipeDirection };

export interface SwipeStackCard {
  id: string;
  /** The side it has gone to; null in the stack. */
  gone: SwipeDirection | null;
  content: ReactNode;
}

export interface SwipeStackProps {
  /** In the order they wait in, behind the one in front. */
  cards: readonly SwipeStackCard[];
  /** The card in front, by its ID; null when none is left. */
  front: string | null;
  /** What a card's stamp says as it goes to a side. */
  stamps: Record<SwipeDirection, string>;
  /** Which side a card leans to, and how clearly its stamp shows, from 0 to 1. Places count in the
   * card's own widths and heights; `shape` is its height over its width. Must be the same function
   * at each render. */
  lean: (at: Point, shape: number) => { direction: SwipeDirection; progress: number };
  /** Where a card goes that is let go there, at this speed per second; null for back. */
  decide: (at: Point, speed: Point, shape: number) => SwipeDirection | null;
  /** The front card was swiped. It leaves when the app says it has gone, else it springs back. */
  onSwipe: (id: string, direction: SwipeDirection) => void;
  /** No finger moves the cards. */
  readOnly?: boolean;
  /** Lies under the cards, for when none is left. */
  children?: ReactNode;
  className?: string;
}

export function SwipeStack({ cards, front, children, className, ...rest }: SwipeStackProps) {
  const next = cards.find((card) => card.gone === null && card.id !== front);
  const placeOf = (card: SwipeStackCard) => {
    if (card.gone !== null) return 'gone';
    if (card.id === front) return 'front';
    return card === next ? 'next' : 'waiting';
  };
  return (
    <div className={cx('ui-swipe', rest.readOnly && 'ui-swipe--read-only', className)}>
      {children}
      {cards.map((card) => (
        <SwipeCard key={card.id} {...rest} card={card} place={placeOf(card)} />
      ))}
    </div>
  );
}

/** Sends a card off, along its way at the speed it has and across it on an arc. */
function flyOff(x: MotionValue<number>, y: MotionValue<number>, to: Point, motion: MotionTokens) {
  const sideways = Math.abs(to.x) > Math.abs(to.y);
  const [along, across] = sideways ? [x, y] : [y, x];
  const end = sideways ? { along: to.x, across: to.y } : { along: to.y, across: to.x };
  along.stop();
  across.stop();
  const from = { along: along.get(), across: across.get() };
  // A card that had gone before the stack was there.
  if (from.along === end.along) return undefined;
  const speed = { along: along.getVelocity(), across: across.getVelocity() };
  const line = arc(from, speed, end);
  const stop = along.on('change', (at) => {
    across.set(line(at));
  });
  // From its place it was sent by a button or a key; else a finger has thrown it.
  const atRest = from.along === 0 && from.across === 0;
  moveTo(along, end.along, atRest ? motion.exit : motion.spring.release, motion);
  return stop;
}

const shapeOf = ({ offsetWidth, offsetHeight }: HTMLElement) => offsetHeight / offsetWidth;

interface SwipeCardProps extends Omit<
  SwipeStackProps,
  'cards' | 'front' | 'children' | 'className'
> {
  card: SwipeStackCard;
  place: 'gone' | 'front' | 'next' | 'waiting';
}

function SwipeCard({ card, place, stamps, lean, decide, onSwipe, readOnly }: SwipeCardProps) {
  const { id, gone, content } = card;
  const motion = MOTION_MODES[useMotionRootMode()];
  const start = gone === null ? { x: 0, y: 0 } : GONE[gone];
  const x = useMotionValue(start.x);
  const y = useMotionValue(start.y);
  const element = useRef<HTMLDivElement>(null);
  const stamp = useRef<Partial<Record<SwipeDirection, HTMLElement | null>>>({});
  /** Its width, while a finger that has just picked it up has yet to move it 8 px; else 0. */
  const picked = useRef(0);
  const shape = useRef(1);
  const inFront = place === 'front';

  useLayoutEffect(() => {
    if (element.current) shape.current = shapeOf(element.current);
    const draw = () => {
      if (!element.current) return;
      const at = { x: x.get(), y: y.get() };
      const px = at.x * picked.current;
      if (Math.abs(px) >= LEANS_BACK_FOR) picked.current = 0;
      const degrees = motion.enabled ? tilt(at.x) + leanBack(px) : 0;
      const across = `${String(at.x * 100)}%`;
      const down = `${String(at.y * 100)}%`;
      element.current.style.transform = `translate(${across}, ${down}) rotate(${String(degrees)}deg)`;
      const { direction, progress } = lean(at, shape.current);
      for (const [name, one] of Object.entries(stamp.current)) {
        if (one) one.style.opacity = String(name === direction ? progress : 0);
      }
    };
    draw();
    const stops = [x.on('change', draw), y.on('change', draw)];
    return () => {
      for (const stop of stops) stop();
    };
  }, [x, y, lean, motion]);

  const { handlers, drop } = useFinger({
    hold: ({ currentTarget }) => {
      if (readOnly) return null;
      const { offsetWidth: width, offsetHeight: height } = currentTarget;
      shape.current = shapeOf(currentTarget);
      x.stop();
      y.stop();
      const from = { x: x.get(), y: y.get() };
      if (from.x === 0 && from.y === 0) picked.current = width;
      return { from, width, height };
    },
    drag: ({ from, width, height }, by) => {
      x.set(from.x + by.x / width);
      y.set(from.y + by.y / height);
    },
    letGo: ({ width, height }, by, px, lifted) => {
      const speed = { x: px.x / width, y: px.y / height };
      setOff(x, speed.x);
      setOff(y, speed.y);
      // A touch that only stops it on its way back asks for nothing.
      const moved = by.x !== 0 || by.y !== 0;
      const at = { x: x.get(), y: y.get() };
      const to = lifted && moved ? decide(at, speed, shape.current) : null;
      // Back it goes, unless the app lets it go: then the effect below sends it off from here.
      moveTo(x, 0, motion.spring.release, motion);
      moveTo(y, 0, motion.spring.release, motion);
      if (to !== null) onSwipe(id, to);
    },
  });

  useLayoutEffect(() => {
    drop();
    if (gone !== null) return flyOff(x, y, GONE[gone], motion);
    moveTo(x, 0, motion.spring.settle, motion);
    moveTo(y, 0, motion.spring.settle, motion);
    return undefined;
  }, [gone, inFront, x, y, motion, drop]);

  return (
    <div
      ref={element}
      className={`ui-card ui-card--interactive ui-swipe__card ui-swipe__card--${place}`}
      inert={!inFront}
      {...handlers}
    >
      {content}
      {(['right', 'left', 'down', 'up'] as const).map((direction) => (
        <span
          key={direction}
          ref={(one) => {
            stamp.current[direction] = one;
          }}
          className={`ui-swipe__stamp ui-swipe__stamp--${direction}`}
          aria-hidden="true"
        >
          {stamps[direction]}
        </span>
      ))}
    </div>
  );
}
