// @vitest-environment jsdom
import { daysOf } from '@attendo/core';
import { MotionRoot } from '@attendo/ui/components/motion-root';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MotionMode } from '@attendo/ui';

// Where the strip of days (8.4) stands: its chosen day in the middle. jsdom lays nothing out, so
// each day here is 44 px wide with 4 px between, in a strip that shows 300 px. The rest of it is
// in classes.test.tsx, and its real place in e2e/journey-attendance.spec.ts.

vi.mock('next-intl/server', () => import('../../../test/intl'));

const { classesCopy } = await import('./copy-server');
const { DayStrip } = await import('./day-strip');
const copy = await classesCopy();
const days = daysOf({ first: '2026-09-01', last: '2026-09-30' });

const scrollTo = vi.fn<(place: ScrollToOptions) => void>();
const disconnect = vi.fn();
let resized: () => void = () => undefined;
let laidOut = true;
beforeEach(() => {
  laidOut = true;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(onResize: () => void) {
        resized = onResize;
      }
      observe() {
        if (laidOut) resized();
      }
      disconnect = disconnect;
    },
  );
  Element.prototype.scrollTo = scrollTo as typeof Element.prototype.scrollTo;
  vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return 16 + 48 * [...(this.parentElement?.children ?? [])].indexOf(this);
  });
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(44);
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(300);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  scrollTo.mockReset();
  disconnect.mockReset();
});

const strip = (chosen: string, mode: MotionMode = 'apple') => (
  <MotionRoot mode={mode}>
    <DayStrip
      copy={copy}
      days={days}
      chosen={chosen}
      today="2026-09-15"
      marked={new Set()}
      onChoose={() => undefined}
    />
  </MotionRoot>
);
const middleOf = (index: number) => 16 + 48 * index - (300 - 44) / 2;

describe('8.4 the strip is centred on its day', () => {
  it('8.4 from the start without moving, then sliding to the one that is chosen', () => {
    const { rerender } = render(strip('2026-09-15'));
    expect(scrollTo).toHaveBeenLastCalledWith({ left: middleOf(14), behavior: 'instant' });
    expect(scrollTo).not.toHaveBeenCalledWith(expect.objectContaining({ behavior: 'smooth' }));
    scrollTo.mockClear();
    rerender(strip('2026-09-20'));
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ left: middleOf(19), behavior: 'smooth' });
  });

  it('PERF-N-001 asks where its day is only once the browser has laid the screen out', () => {
    laidOut = false;
    render(strip('2026-09-15'));
    expect(scrollTo).not.toHaveBeenCalled();
    act(() => {
      resized();
    });
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ left: middleOf(14), behavior: 'instant' });
  });

  it('SET-F-030 jumps to it in None mode', () => {
    const { rerender } = render(strip('2026-09-15', 'none'));
    rerender(strip('2026-09-20', 'none'));
    expect(scrollTo).toHaveBeenLastCalledWith({ left: middleOf(19), behavior: 'instant' });
  });

  it('8.4 stays where the student has moved it, until the screen turns', () => {
    const { rerender, unmount } = render(strip('2026-09-15'));
    scrollTo.mockClear();
    // Such as after a mark.
    rerender(strip('2026-09-15'));
    expect(scrollTo).not.toHaveBeenCalled();
    act(() => {
      resized();
    });
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ left: middleOf(14), behavior: 'instant' });
    expect(disconnect).not.toHaveBeenCalled();
    unmount();
    expect(disconnect).toHaveBeenCalledTimes(1);
  });
});
