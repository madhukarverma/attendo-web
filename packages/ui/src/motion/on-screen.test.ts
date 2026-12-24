import { afterEach, describe, expect, it, vi } from 'vitest';
import { watchOnScreen } from './on-screen';

type Report = (entries: { isIntersecting: boolean }[]) => void;

/** The browser's side: a page that can be hidden, and an observer the test speaks for. */
function setUp() {
  const page = Object.assign(new EventTarget(), { hidden: false });
  const element = { ownerDocument: page } as unknown as Element;
  const observe = vi.fn<(element: Element) => void>();
  const disconnect = vi.fn<() => void>();
  let look: Report = () => undefined;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe = observe;
      disconnect = disconnect;
      constructor(report: Report) {
        look = report;
      }
    },
  );
  const reports: boolean[] = [];
  const stop = watchOnScreen(element, (onScreen) => reports.push(onScreen));
  return {
    element,
    observe,
    disconnect,
    reports,
    stop,
    see: (...views: boolean[]) => {
      look(views.map((isIntersecting) => ({ isIntersecting })));
    },
    hide: (hidden: boolean) => {
      page.hidden = hidden;
      page.dispatchEvent(new Event('visibilitychange'));
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('9.7 idle loops run only on screen', () => {
  it('9.7 it says nothing until the browser has looked, then follows the scrolling', () => {
    const { element, observe, reports, see } = setUp();
    expect(observe).toHaveBeenCalledExactlyOnceWith(element);
    expect(reports).toEqual([]);
    see(true);
    see(false);
    expect(reports).toEqual([true, false]);
    // Two looks reported together: the last one counts.
    see(true, false);
    expect(reports.at(-1)).toBe(false);
  });

  it('9.7 a hidden tab counts as off screen, and coming back as on screen again', () => {
    const { reports, see, hide } = setUp();
    see(true);
    hide(true);
    hide(false);
    expect(reports).toEqual([true, false, true]);
    // Scrolled away meanwhile: showing the tab isn't enough.
    see(false);
    hide(true);
    hide(false);
    expect(reports.slice(3)).toEqual([false, false, false]);
  });

  it('9.7 it stops looking and listening when told to', () => {
    const { disconnect, reports, see, hide, stop } = setUp();
    see(true);
    stop();
    expect(disconnect).toHaveBeenCalledOnce();
    hide(true);
    expect(reports).toEqual([true]);
  });
});
