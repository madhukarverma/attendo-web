// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Point } from '../motion/finger';
import { MotionRoot } from './motion-root';
import { SwipeStack, type SwipeDirection } from './swipe-stack';

// What the stack of cards (8.4) makes of a finger, and what it asks and tells the app, in jsdom
// (ADR-0030). It has no layout: here every card is 200 x 100 px. Its flight, its springs and real
// fingers are e2e/swipe.spec.ts's.

let now = 0;

beforeEach(() => {
  now = 0;
  HTMLElement.prototype.setPointerCapture = vi.fn();
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(200);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(100);
  // An event at 0 would count as one without a time.
  vi.spyOn(Event.prototype, 'timeStamp', 'get').mockImplementation(() => 1_000 + now);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const STAMPS = { right: 'PRESENT', left: 'ABSENT', down: 'NO CLASS', up: 'PRESENT ×2' };

/** Leans to the right, half as strongly as it has come far. */
const lean = ({ x }: Point) => ({ direction: 'right' as const, progress: Math.abs(x) / 2 });

interface Asked {
  decide?: (at: Point, speed: Point) => SwipeDirection | null;
  refuses?: boolean;
  readOnly?: boolean;
}

function stack({ decide = () => 'right', refuses = false, readOnly = false }: Asked = {}) {
  const onSwipe = vi.fn();
  const asked = vi.fn(decide);
  function Demo() {
    const [gone, setGone] = useState<Record<string, SwipeDirection>>({});
    return (
      <MotionRoot mode="none">
        <SwipeStack
          cards={['DSA', 'Maths', 'OS'].map((id) => ({ id, gone: gone[id] ?? null, content: id }))}
          stamps={STAMPS}
          lean={lean}
          decide={asked}
          onSwipe={(id, direction) => {
            onSwipe(id, direction);
            if (!refuses) setGone((before) => ({ ...before, [id]: direction }));
          }}
          readOnly={readOnly}
        >
          <button
            onClick={() => {
              setGone({});
            }}
          >
            Bring them back
          </button>
        </SwipeStack>
      </MotionRoot>
    );
  }
  render(<Demo />);
  return { onSwipe, decide: asked };
}

const card = (name: string) => screen.getByText(name, { selector: '.ui-swipe__card' });
const place = (name: string) => card(name).style.transform;
const IN_PLACE = 'translate(0%, 0%) rotate(0deg)';

/** Motion draws on the next frame. */
const drawn = () =>
  act(async () => {
    await new Promise(requestAnimationFrame);
  });

const finger = { pointerId: 1, isPrimary: true, button: 0 };

/** A finger on a card: down in the middle, at these places from there (px, ms), then up. */
function swipe(name: string, places: [x: number, y: number, at: number][], how = {}) {
  const on = card(name);
  fireEvent.pointerDown(on, { ...finger, clientX: 100, clientY: 50, ...how });
  let last = { clientX: 100, clientY: 50 };
  for (const [x, y, at] of places) {
    now = at;
    last = { clientX: 100 + x, clientY: 50 + y };
    fireEvent.pointerMove(on, { ...finger, ...last, ...how });
  }
  return {
    end: (end: typeof fireEvent.pointerUp = fireEvent.pointerUp) =>
      end(on, { ...finger, ...last, ...how }),
  };
}

describe('SwipeStack (8.4)', () => {
  it('goes with the finger, in its own size, and shows the stamp of its side', async () => {
    stack({ decide: () => null });
    const { end } = swipe('DSA', [[50, -10, 16]]);
    // Another finger moves nothing.
    fireEvent.pointerMove(card('DSA'), { pointerId: 2, clientX: 300, clientY: 90 });
    await drawn();
    expect(place('DSA')).toBe('translate(25%, -10%) rotate(0deg)');
    const strength = (stamp: string) =>
      [...card('DSA').children].find(({ textContent }) => textContent === stamp);
    expect(strength('PRESENT')).toHaveProperty('style.opacity', '0.125');
    expect(strength('ABSENT')).toHaveProperty('style.opacity', '0');
    end();
    await drawn();
    expect(place('DSA')).toBe(IN_PLACE);
    expect(strength('PRESENT')).toHaveProperty('style.opacity', '0');
  });

  it('asks where the card goes, by its place and its speed, and tells the app', async () => {
    const { onSwipe, decide } = stack();
    // 40 px across and 20 down in its last 50 ms: 800 and 400 px a second.
    swipe('DSA', [
      [20, 0, 500],
      [60, 20, 550],
    ]).end();
    expect(decide.mock.calls).toEqual([
      [
        { x: 0.3, y: 0.2 },
        { x: 4, y: 4 },
      ],
    ]);
    expect(onSwipe.mock.calls).toEqual([['DSA', 'right']]);
    await drawn();
    expect(place('DSA')).toBe('translate(120%, 20%) rotate(0deg)');
  });

  it('leaves the card where it is, unless the app sends it off', async () => {
    const { onSwipe } = stack({ refuses: true });
    swipe('DSA', [[150, 0, 16]]).end();
    await drawn();
    expect(onSwipe).toHaveBeenCalledTimes(1);
    expect(place('DSA')).toBe(IN_PLACE);
    expect(card('DSA').hasAttribute('inert')).toBe(false);
  });

  it('gives the finger, the keyboard and a screen reader the card in front only', async () => {
    const { onSwipe } = stack();
    const inert = () => ['DSA', 'Maths', 'OS'].map((name) => card(name).hasAttribute('inert'));
    expect(inert()).toEqual([false, true, true]);
    swipe('DSA', [[90, 0, 16]]).end();
    expect(inert()).toEqual([true, false, true]);
    swipe('Maths', [[90, 0, 32]]).end();
    swipe('OS', [[90, 0, 48]]).end();
    expect(inert()).toEqual([true, true, true]);
    expect(onSwipe.mock.calls.map(([id]) => String(id))).toEqual(['DSA', 'Maths', 'OS']);
    fireEvent.click(screen.getByRole('button', { name: 'Bring them back' }));
    await drawn();
    expect(inert()).toEqual([false, true, true]);
    expect(['DSA', 'Maths', 'OS'].map(place)).toEqual([IN_PLACE, IN_PLACE, IN_PLACE]);
  });

  it('asks for nothing when nobody has swiped', () => {
    const { onSwipe, decide } = stack();
    swipe('DSA', []).end();
    swipe('DSA', [[150, 0, 16]]).end(fireEvent.pointerCancel);
    swipe('DSA', [[150, 0, 32]], { button: 2 }).end();
    swipe('DSA', [[150, 0, 48]], { isPrimary: false }).end();
    expect(decide).not.toHaveBeenCalled();
    expect(onSwipe).not.toHaveBeenCalled();
  });

  it('stays put while it can only be read', async () => {
    const { onSwipe } = stack({ readOnly: true });
    const { end } = swipe('DSA', [[150, 0, 16]]);
    await drawn();
    expect(place('DSA')).toBe(IN_PLACE);
    end();
    expect(onSwipe).not.toHaveBeenCalled();
  });

  it('forgets the finger on a card that is taken from under it', async () => {
    const { onSwipe } = stack();
    swipe('DSA', [[90, 0, 16]]).end();
    const { end } = swipe('Maths', [[50, 0, 32]]);
    fireEvent.click(screen.getByRole('button', { name: 'Bring them back' }));
    fireEvent.pointerMove(card('Maths'), { ...finger, clientX: 300, clientY: 50 });
    end();
    await drawn();
    expect(place('Maths')).toBe(IN_PLACE);
    expect(onSwipe).toHaveBeenCalledTimes(1);
  });
});
