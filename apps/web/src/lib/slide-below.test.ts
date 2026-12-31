// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { slideBelow, slideTo, useSlideBelow } from './slide-below';

// What a browser can't be made to show on demand: something arrives while the page still makes room
// for what came before it. How it looks, and that nothing jumps, is e2e/journey-semester.spec.ts's
// and e2e/home.spec.ts's.

/** jsdom lays nothing out: how high each element is, 0 for those left out, one below the other. */
const heights = new Map<Element, number>();

/** The elements of a page by their text. */
function page(html: string, height: Record<string, number>) {
  document.body.innerHTML = html;
  const all = [...document.querySelectorAll<HTMLElement>('main *')];
  const by = (text: string) => {
    const element = all.find(({ textContent }) => textContent === text);
    if (!element) throw new Error(`No ${text}`);
    return element;
  };
  for (const [text, value] of Object.entries(height)) heights.set(by(text), value);
  return by;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    let top = 0;
    for (const [element, height] of heights) {
      const before = element.compareDocumentPosition(this) & Node.DOCUMENT_POSITION_FOLLOWING;
      if (before && element.isConnected && (element as HTMLElement).style.display !== 'none') {
        top += height;
      }
    }
    return top;
  });
  // The blocks are where their style holds them: those on their way are `sliding`'s.
  vi.spyOn(window, 'getComputedStyle').mockImplementation(
    (element) =>
      ({
        opacity: '1',
        translate: (element as HTMLElement).style.translate || (sliding.get(element) ?? 'none'),
      }) as CSSStyleDeclaration,
  );
});
afterEach(() => {
  heights.clear();
  sliding.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** What is on its way to its place just now, and how far it has come. */
const sliding = new Map<Element, string>();

const SETTLES = /--motion-settle/u;

/** Each `translate` that these elements are given, while `change` runs. */
function movesOf(elements: Record<string, HTMLElement>, change: () => void) {
  const moves: string[] = [];
  const spies = Object.entries(elements).map(([name, element]) =>
    vi.spyOn(element.style, 'translate', 'set').mockImplementation((value) => {
      if (value !== '') moves.push(`${name} ${value}`);
      element.style.setProperty('translate', value);
    }),
  );
  change();
  for (const spy of spies) spy.mockRestore();
  return moves;
}

describe('PERF-N-001 9.8 what arrives late on a page', () => {
  it('fades in, and what is below it slides from where it was', () => {
    const by = page('<main><p>Line</p><div>Cards</div><p>Edit</p></main>', { Line: 24, Cards: 90 });
    const moves = movesOf({ cards: by('Cards'), edit: by('Edit') }, () => {
      slideBelow(by('Line'));
    });
    expect(moves).toEqual(['cards 0 -24px', 'edit 0 -24px']);
    expect(by('Line').style.transition).toContain('--motion-enter');
    expect(by('Cards').style.transition).toMatch(SETTLES);
  });

  it('in a card it moves the cards after it and what follows them, not those before it', () => {
    const by = page(
      `<main><header>Hi</header>
        <div data-blocks>
          <section>First</section><section><p>Late</p></section><section>Last</section>
        </div>
        <footer>Edit</footer></main>`,
      { Late: 40 },
    );
    const blocks = { hi: by('Hi'), first: by('First'), last: by('Last'), edit: by('Edit') };
    const moves = movesOf(blocks, () => {
      slideBelow(by('Late'));
    });
    expect(moves).toEqual(['last 0 -40px', 'edit 0 -40px']);
    expect(by('First').style.transition).toBe('');
  });

  it('leaves alone what keeps its place, as when it comes instead of something as high', () => {
    const by = page('<main><p>Line</p><div>Cards</div></main>', { Line: 0 });
    slideBelow(by('Line'));
    expect(by('Line').style.transition).toContain('--motion-enter');
    expect(by('Cards').getAttribute('style')).toBeNull();
  });

  it('moves nothing if it is there from the start', () => {
    const { result, rerender } = renderHook(({ there }) => useSlideBelow(there), {
      initialProps: { there: true },
    });
    expect(result.current).toBeUndefined();
    rerender({ there: false });
    expect(result.current).toBeUndefined();
    expect(renderHook(() => useSlideBelow(false)).result.current).toBe(slideBelow);
  });
});

describe('PERF-N-001 9.8 what arrives while the page still makes room', () => {
  /** Home, whose cards are still on their way down for a line that came a moment ago. */
  function home() {
    const by = page('<main><section>New</section><div>Cards</div></main>', {});
    sliding.set(by('Cards'), '0px -30px');
    return { arrived: by('New'), cards: by('Cards') };
  }

  it('MOT-U-009 waits until the blocks have stood still for a frame, then all go on from there', () => {
    const { arrived, cards } = home();
    slideBelow(arrived);
    expect(arrived.style.display).toBe('none');
    expect(cards.style.translate).toBe('0px -30px');
    expect(cards.style.transition).not.toMatch(SETTLES);
    vi.advanceTimersToNextFrame();
    expect(arrived.style.display).toBe('none');
    vi.advanceTimersToNextFrame();
    expect(arrived.style.display).toBe('');
    expect(arrived.style.transition).toContain('--motion-enter');
    expect(cards.style.translate).toBe('');
    expect(cards.style.transition).toMatch(SETTLES);
  });

  it('MOT-U-009 what comes during that wait joins it, and the blocks go to their new places once', () => {
    const by = page(
      `<main>
        <header data-blocks><p>Hi</p><p>Line</p></header>
        <section>Card</section><div>Cards</div><p>Edit</p>
      </main>`,
      { Line: 20, Card: 100 },
    );
    const [line, card, cards, edit] = [by('Line'), by('Card'), by('Cards'), by('Edit')];
    sliding.set(cards, '0px -30px');
    const next = () => movesOf({ card, cards, edit }, () => vi.advanceTimersToNextFrame());

    const stops = movesOf({ card, cards, edit }, () => {
      slideBelow(card);
    });
    expect(stops).toEqual(['cards 0 -30px']);
    expect(next()).toEqual([]);
    // A frame later, above the first. Those that stand still aren't on their way, and yet it waits.
    sliding.clear();
    slideBelow(line);
    expect(line.style.display).toBe('none');
    expect(next()).toEqual([]);
    expect([line, card].map(({ style }) => style.display)).toEqual(['none', 'none']);

    // Held once more, by all that came: 30 px still to go, 100 for the card and 20 for the line.
    expect(next().slice(-3)).toEqual(['card 0 -20px', 'cards 0 -150px', 'edit 0 -120px']);
    expect([line, card].map(({ style }) => style.display)).toEqual(['', '']);
    for (const { style } of [line, card]) expect(style.transition).toContain('--motion-enter');
    for (const { style } of [card, cards, edit]) {
      expect(style.translate).toBe('');
      expect(style.transition).toMatch(SETTLES);
    }
  });

  it('PERF-N-001 taken away meanwhile, it leaves nothing out of place', () => {
    const { arrived, cards } = home();
    slideBelow(arrived);
    arrived.remove();
    vi.advanceTimersToNextFrame();
    vi.advanceTimersToNextFrame();
    expect(cards.style.translate).toBe('');
    expect(cards.style.transition).toMatch(SETTLES);
  });
});

it('9.8 rows that change places slide there from where they are, and the others stay', () => {
  const by = page('<main><ul><li>One</li><li>Two</li><li>Three</li></ul></main>', {
    One: 50,
    Two: 60,
    Three: 50,
  });
  const [one, two, three] = [by('One'), by('Two'), by('Three')];
  const moves = movesOf({ one, two, three }, () => {
    slideTo([one, two, three], () => {
      one.before(two);
    });
  });
  expect(moves).toEqual(['one 0 -60px', 'two 0 50px']);
  expect(three.getAttribute('style')).toBeNull();
});
