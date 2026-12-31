// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { slideBelow } from './slide-below';

// What a browser can't be made to show on demand: something arrives while the page still makes room
// for what came before it. How it looks, and that nothing jumps, is journey-semester.spec.ts's.

/** Home, whose cards are still on their way down for a line that came a moment ago. */
function page() {
  document.body.innerHTML = '<main><section>New</section><div>Cards</div></main>';
  const [arrived, cards] = document.querySelectorAll<HTMLElement>('main > *');
  if (!arrived || !cards) throw new Error('No page');
  vi.spyOn(window, 'getComputedStyle').mockImplementation(
    (element) =>
      ({
        opacity: '1',
        translate: element === cards ? cards.style.translate || '0px -30px' : 'none',
      }) as CSSStyleDeclaration,
  );
  return { arrived, cards };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('PERF-N-001 9.8 what arrives while the page still makes room', () => {
  it('MOT-U-009 waits until the blocks have stood still for a frame, then all go on from there', () => {
    const { arrived, cards } = page();
    slideBelow(arrived);
    expect(arrived.style.display).toBe('none');
    expect(cards.style.translate).toBe('0px -30px');
    expect(cards.style.transition).not.toContain('--motion-settle');
    vi.advanceTimersToNextFrame();
    expect(arrived.style.display).toBe('none');
    vi.advanceTimersToNextFrame();
    expect(arrived.style.display).toBe('');
    expect(arrived.style.transition).toContain('--motion-enter');
    expect(cards.style.translate).toBe('');
    expect(cards.style.transition).toContain('--motion-settle');
  });

  it('PERF-N-001 taken away meanwhile, it leaves nothing out of place', () => {
    const { arrived, cards } = page();
    slideBelow(arrived);
    arrived.remove();
    vi.advanceTimersToNextFrame();
    vi.advanceTimersToNextFrame();
    expect(cards.style.translate).toBe('');
    expect(cards.style.transition).toContain('--motion-settle');
  });
});
