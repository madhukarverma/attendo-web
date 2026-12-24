import { describe, expect, test } from 'vitest';
import type { Mark } from './summary';
import {
  SWIPE_MARKS,
  swipeCommit,
  swipedBy,
  swipeKeyAction,
  swipeLean,
  type SwipeDirection,
  type SwipeVector,
} from './swipe';

/** A phone's card: 358 px wide, 340 px high. Its rules are written here in pixels. */
const CARD = { width: 358, height: 340 };
const px = (x: number, y: number): SwipeVector => ({
  x: x / CARD.width,
  y: y / CARD.height,
});

const DIRECTIONS: SwipeDirection[] = ['right', 'left', 'down', 'up'];

describe('ATT-F-020 the marks', () => {
  test('ATT-F-020 right is present, left absent, down "No class" and up present ×2', () => {
    expect(SWIPE_MARKS).toEqual({
      right: { status: 'present', sessions: 1 },
      left: { status: 'absent', sessions: 1 },
      down: { status: 'cancelled', sessions: 1 },
      up: { status: 'present', sessions: 2 },
    });
  });

  test('ATT-F-020 a card comes back from the side its mark sent it to', () => {
    expect(DIRECTIONS.map((direction) => swipedBy(SWIPE_MARKS[direction]))).toEqual(DIRECTIONS);
    // Only List mode can make this one.
    const absentTwice: Mark = { status: 'absent', sessions: 2 };
    expect(swipedBy(absentTwice)).toBe('left');
  });
});

describe('ATT-F-020 how a card leans', () => {
  test('ATT-F-020 the side that is nearer to marking counts, for the stamp and for its strength', () => {
    expect(swipeLean({ x: 0, y: 0 }).progress).toBe(0);
    expect(swipeLean({ x: 0.14, y: 0 })).toEqual({ direction: 'right', progress: 0.5 });
    expect(swipeLean({ x: -0.28, y: 0.1 })).toEqual({ direction: 'left', progress: 1 });
    // As far down as across, in pixels, is further towards marking: 20% against 28%.
    expect(swipeLean(px(60, 60)).direction).toBe('down');
    expect(swipeLean(px(60, -60)).direction).toBe('up');
    expect(swipeLean({ x: 0, y: -0.4 }).progress).toBeCloseTo(2);
  });
});

describe('ATT-F-020 letting go', () => {
  const still = { x: 0, y: 0 };

  test('ATT-F-020 marks from exactly 28% of the width, or 20% of the height', () => {
    expect(swipeCommit({ x: 0.28, y: 0 }, still)).toBe('right');
    expect(swipeCommit({ x: -0.28, y: 0 }, still)).toBe('left');
    expect(swipeCommit({ x: 0, y: 0.2 }, still)).toBe('down');
    expect(swipeCommit({ x: 0, y: -0.2 }, still)).toBe('up');
    expect(swipeCommit({ x: 0.279, y: 0 }, still)).toBeNull();
    expect(swipeCommit({ x: -0.279, y: 0 }, still)).toBeNull();
    expect(swipeCommit({ x: 0, y: 0.199 }, still)).toBeNull();
    expect(swipeCommit({ x: 0, y: -0.199 }, still)).toBeNull();
  });

  test('ATT-F-020 it does so whatever the card measures', () => {
    for (let width = 280; width <= 440; width += 1) {
      const step = width * 0.28;
      expect(swipeCommit({ x: step / width, y: 0 }, still)).toBe('right');
      expect(swipeCommit({ x: 0, y: -(width * 0.2) / width }, still)).toBe('up');
    }
  });

  test('ATT-F-020 a tap marks nothing', () => {
    expect(swipeCommit(still, still)).toBeNull();
  });

  test('ATT-F-020 a flick marks when 0.15 s more of it would be far enough', () => {
    // 28% of 358 px is 100.2 px.
    expect(swipeCommit(px(40, 0), px(402, 0))).toBe('right');
    expect(swipeCommit(px(40, 0), px(400, 0))).toBeNull();
    expect(swipeCommit(px(-40, 0), px(-402, 0))).toBe('left');
    // 20% of 340 px is 68 px.
    expect(swipeCommit(px(0, 30), px(0, 254))).toBe('down');
    expect(swipeCommit(px(0, 30), px(0, 253))).toBeNull();
    expect(swipeCommit(px(0, -30), px(0, -254))).toBe('up');
  });

  test('ATT-F-020 of two sides that are far enough, the one further towards marking wins', () => {
    expect(swipeCommit(px(110, 100), still)).toBe('down');
    expect(swipeCommit(px(160, 100), still)).toBe('right');
    expect(swipeCommit({ x: 0.28, y: -0.2 }, still)).toBe('right');
  });

  test('ATT-F-020 a flick back means "no", however far the drag was and however hard the flick', () => {
    expect(swipeCommit(px(150, 0), px(-1100, 0))).toBeNull();
    expect(swipeCommit(px(150, 0), px(-4000, 0))).toBeNull();
    expect(swipeCommit(px(-150, 0), px(4000, 0))).toBeNull();
    expect(swipeCommit(px(0, 150), px(0, -4000))).toBeNull();
    expect(swipeCommit(px(0, -150), px(0, 4000))).toBeNull();
  });

  test('ATT-F-020 a finger that only slows down on its way still marks', () => {
    // It ends at 90 px, on the same side.
    expect(swipeCommit(px(120, 0), px(-200, 0))).toBe('right');
  });

  test('ATT-F-020 a flick to another side takes the card there, or nowhere', () => {
    // From 110 px to the right, which is far enough, up to 170 px above.
    expect(swipeCommit(px(110, -20), px(0, -1000))).toBe('up');
    // Up is where it would end, and that isn't far enough: the drag to the right counts no more.
    expect(swipeCommit(px(110, -20), px(-500, -270))).toBeNull();
  });
});

describe('ATT-F-020 the keys', () => {
  const press = (key: string, held: Partial<Parameters<typeof swipeKeyAction>[0]> = {}) =>
    swipeKeyAction({
      key,
      altKey: false,
      ctrlKey: false,
      metaKey: false,
      shiftKey: false,
      ...held,
    });

  test('ATT-F-020 an arrow swipes the card its way', () => {
    expect(['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].map((key) => press(key))).toEqual(
      DIRECTIONS,
    );
  });

  test('ATT-F-030 Ctrl+Z and ⌘Z undo, with Caps Lock too', () => {
    expect(press('z', { ctrlKey: true })).toBe('undo');
    expect(press('z', { metaKey: true })).toBe('undo');
    expect(press('Z', { metaKey: true })).toBe('undo');
  });

  test('ATT-F-020 the browser and the system keep their own keys', () => {
    for (const held of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey']) {
      expect(press('ArrowLeft', { [held]: true })).toBeNull();
    }
    expect(press('Z', { shiftKey: true, metaKey: true })).toBeNull();
    expect(press('z', { altKey: true, ctrlKey: true })).toBeNull();
    expect(press('y', { ctrlKey: true })).toBeNull();
    expect(['z', 'Enter', ' ', 'Tab', 'constructor'].map((key) => press(key))).toEqual(
      Array(5).fill(null),
    );
  });
});
