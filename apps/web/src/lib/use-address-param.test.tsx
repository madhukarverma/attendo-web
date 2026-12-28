// @vitest-environment jsdom
import { act, cleanup, render, renderHook } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAddressParam } from './use-address-param';

// A choice kept in the address (8.4: the day on Classes): it shows at once, stays after a reload,
// and changes without a new page. Next.js's side of it, offline and in Safari, which stops an
// address that changes too often, is in e2e/journey-attendance.spec.ts.

vi.mock('next/navigation', () => import('../test/address'));

function open(address: string) {
  window.history.replaceState(null, '', address);
  const { result, unmount } = renderHook(() => useAddressParam('date'));
  return {
    shown: () => result.current[0],
    choose(value: string | null) {
      act(() => {
        result.current[1](value);
      });
    },
    leave: unmount,
  };
}

function pass(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}
/** Such as by a link to the same page. */
function goTo(address: string) {
  act(() => {
    window.history.replaceState(null, '', address);
  });
}
const query = () => window.location.search;

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('8.4 a choice in the address', () => {
  it('8.4 is there from the start', () => {
    expect(open('/app/classes?date=2026-09-14').shown()).toBe('2026-09-14');
    expect(open('/app/classes').shown()).toBeNull();
  });

  it('4.8 is drawn from a copy of the page that was made without it, then shows', () => {
    const Shown = () => <p>{useAddressParam('date')[0] ?? 'today'}</p>;
    const mismatch = vi.fn();
    window.history.replaceState(null, '', '/app/classes?date=2026-09-14');
    const container = document.body.appendChild(document.createElement('div'));
    // What the server sends for any address of the page, and so what the service worker keeps.
    container.innerHTML = renderToString(<Shown />);
    expect(container.textContent).toBe('today');
    render(<Shown />, { container, hydrate: true, onRecoverableError: mismatch });
    expect(container.textContent).toBe('2026-09-14');
    expect(mismatch).not.toHaveBeenCalled();
  });

  it('8.4 changes and goes without touching the rest of the address, or the history', () => {
    const entries = window.history.length;
    const day = open('/app/classes?mode=swipe#main');
    day.choose('2026-09-14');
    pass(300);
    expect(day.shown()).toBe('2026-09-14');
    expect(window.location.href).toBe(
      `${window.location.origin}/app/classes?mode=swipe&date=2026-09-14#main`,
    );
    day.choose(null);
    expect(day.shown()).toBeNull();
    pass(300);
    expect(query()).toBe('?mode=swipe');
    expect(window.history.length).toBe(entries);
  });

  it('PERF-N-004 shows at once, and is in the address once the student stops choosing', () => {
    const day = open('/app/classes');
    const written = vi.spyOn(window.history, 'replaceState');
    for (const date of ['2026-09-14', '2026-09-13', '2026-09-12']) {
      day.choose(date);
      expect(day.shown()).toBe(date);
      pass(299);
    }
    expect(written).not.toHaveBeenCalled();
    pass(1);
    expect(query()).toBe('?date=2026-09-12');
    expect(written).toHaveBeenCalledTimes(1);
    expect(day.shown()).toBe('2026-09-12');
  });

  it('8.4 a link has the last word: before a choice is in the address, and after', () => {
    const day = open('/app/classes');
    day.choose('2026-09-14');
    goTo('/app/classes?date=2026-09-01');
    expect(day.shown()).toBe('2026-09-01');
    pass(300);
    expect(query()).toBe('?date=2026-09-01');
    day.choose('2026-09-14');
    pass(300);
    // The Classes tab, whose link has no day.
    goTo('/app/classes');
    expect(day.shown()).toBeNull();
  });

  it('8.4 is in the address before a link pressed meanwhile opens its page, and only once', () => {
    const day = open('/app/classes');
    const written = vi.spyOn(window.history, 'replaceState');
    const link = document.body.appendChild(document.createElement('a'));
    let atPress = '';
    link.addEventListener('click', () => {
      atPress = query();
    });
    day.choose('2026-09-14');
    act(() => {
      document.body.click();
    });
    expect(written).not.toHaveBeenCalled();
    act(() => {
      link.click();
    });
    expect(atPress).toBe('?date=2026-09-14');
    pass(300);
    expect(written).toHaveBeenCalledTimes(1);
    link.remove();
  });

  it('8.4 a link to the same screen has the last word also when it is pressed at once', () => {
    const day = open('/app/classes');
    const tab = document.body.appendChild(document.createElement('a'));
    tab.addEventListener('click', () => {
      window.history.replaceState(null, '', '/app/classes');
    });
    day.choose('2026-09-14');
    act(() => {
      tab.click();
    });
    expect(day.shown()).toBeNull();
    pass(300);
    expect(query()).toBe('');
    tab.remove();
  });

  it('8.4 leaves the address of the page that comes next alone', () => {
    const day = open('/app/classes');
    day.choose('2026-09-14');
    day.leave();
    goTo('/app/tasks');
    pass(300);
    expect(window.location.pathname + query()).toBe('/app/tasks');
  });
});
