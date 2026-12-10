import { describe, expect, test } from 'vitest';
import { markForSwipe, swipeCommit, swipeKeyAction, swipePreview } from './swipe';

const card = { width: 300, height: 400, vx: 0, vy: 0 };

describe('ATT-F-020 swipe directions', () => {
  test('ATT-F-020 right = present, left = absent, down = no class, up = present ×2', () => {
    expect(markForSwipe('right')).toEqual({ status: 'present', sessions: 1 });
    expect(markForSwipe('left')).toEqual({ status: 'absent', sessions: 1 });
    expect(markForSwipe('down')).toEqual({ status: 'cancelled', sessions: 1 });
    expect(markForSwipe('up')).toEqual({ status: 'present', sessions: 2 });
  });

  test('ATT-F-020 each call returns a fresh mark', () => {
    const mark = markForSwipe('right');
    mark.sessions = 2;
    expect(markForSwipe('right').sessions).toBe(1);
  });
});

describe('ATT-F-020 commit thresholds', () => {
  test('ATT-F-020 a horizontal drag commits past 28% of the width', () => {
    expect(swipeCommit({ ...card, dx: 84, dy: 0 })).toBe('right'); // exactly 28%
    expect(swipeCommit({ ...card, dx: -90, dy: 10 })).toBe('left');
    expect(swipeCommit({ ...card, dx: 83, dy: 0 })).toBeNull();
  });

  test('ATT-F-020 a vertical drag commits past 20% of the height', () => {
    expect(swipeCommit({ ...card, dx: 0, dy: 80 })).toBe('down'); // exactly 20%
    expect(swipeCommit({ ...card, dx: 5, dy: -100 })).toBe('up');
    expect(swipeCommit({ ...card, dx: 0, dy: -79 })).toBeNull();
  });

  test('ATT-F-020 a flick commits when the projected end passes (position + velocity × 0.15 s)', () => {
    // 30 px + 400 px/s × 0.15 s = 90 px, past 84 px.
    expect(swipeCommit({ ...card, dx: 30, dy: 0, vx: 400 })).toBe('right');
    // 30 px + 300 px/s × 0.15 s = 75 px, short of 84 px.
    expect(swipeCommit({ ...card, dx: 30, dy: 0, vx: 300 })).toBeNull();
  });

  test('ATT-F-020 the flick decides the direction when it passes', () => {
    expect(swipeCommit({ ...card, dx: 90, dy: 0, vx: 0, vy: -1000 })).toBe('up');
  });

  test('ATT-F-020 a drag past the threshold still commits when the flick goes back', () => {
    expect(swipeCommit({ ...card, dx: 100, dy: 0, vx: -200 })).toBe('right');
  });

  test('ATT-F-020 the axis with more progress wins', () => {
    // 90 / 84 = 1.07 across, 100 / 80 = 1.25 down.
    expect(swipeCommit({ ...card, dx: 90, dy: 100 })).toBe('down');
  });

  test('ATT-F-020 no movement, or a card with no size, springs back', () => {
    expect(swipeCommit({ ...card, dx: 0, dy: 0 })).toBeNull();
    expect(swipeCommit({ dx: 50, dy: 50, vx: 0, vy: 0, width: 0, height: 0 })).toBeNull();
  });
});

describe('ATT-F-020 stamp preview while dragging', () => {
  test('ATT-F-020 the stamp fades in with the drag, capped at the threshold', () => {
    expect(swipePreview({ ...card, dx: 42, dy: 0 })).toEqual({ direction: 'right', progress: 0.5 });
    expect(swipePreview({ ...card, dx: 0, dy: -160 })).toEqual({ direction: 'up', progress: 1 });
    expect(swipePreview({ ...card, dx: 0, dy: 0 })).toBeNull();
  });
});

describe('ATT-F-020 keyboard', () => {
  test.each([
    ['ArrowRight', 'right'],
    ['ArrowLeft', 'left'],
    ['ArrowDown', 'down'],
    ['ArrowUp', 'up'],
  ] as const)('ATT-F-020 %s marks %s', (key, action) => {
    expect(swipeKeyAction({ key })).toBe(action);
  });

  test('ATT-F-030 Ctrl+Z and ⌘+Z undo', () => {
    expect(swipeKeyAction({ key: 'z', ctrlKey: true })).toBe('undo');
    expect(swipeKeyAction({ key: 'Z', metaKey: true })).toBe('undo');
  });

  test('ATT-F-020 other keys, and arrows with Ctrl or ⌘, do nothing', () => {
    expect(swipeKeyAction({ key: 'z' })).toBeNull();
    expect(swipeKeyAction({ key: 'Enter' })).toBeNull();
    expect(swipeKeyAction({ key: 'ArrowRight', ctrlKey: true })).toBeNull();
  });
});
