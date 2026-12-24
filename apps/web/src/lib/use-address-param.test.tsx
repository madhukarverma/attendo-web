// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAddressParam } from './use-address-param';

// A choice kept in the address (8.4: the day on Classes): it shows, stays after a reload, and
// changes without a new page. Its Next.js side, offline too, is proved in the browser
// (e2e/journey-attendance.spec.ts).

vi.mock('next/navigation', () => import('../test/address'));

function open(address: string) {
  window.history.replaceState(null, '', address);
  const { result } = renderHook(() => useAddressParam('date'));
  return {
    shown: () => result.current[0],
    choose(value: string | null) {
      act(() => {
        result.current[1](value);
      });
    },
  };
}

afterEach(cleanup);

describe('8.4 a choice in the address', () => {
  it('8.4 is there from the start', () => {
    expect(open('/app/classes?date=2026-09-14').shown()).toBe('2026-09-14');
    expect(open('/app/classes').shown()).toBeNull();
  });

  it('8.4 changes and goes without touching the rest of the address, or the history', () => {
    const entries = window.history.length;
    const day = open('/app/classes?mode=swipe#main');
    day.choose('2026-09-14');
    expect(day.shown()).toBe('2026-09-14');
    expect(window.location.href).toBe(
      `${window.location.origin}/app/classes?mode=swipe&date=2026-09-14#main`,
    );
    day.choose('2026-09-16');
    expect(window.location.search).toBe('?mode=swipe&date=2026-09-16');
    day.choose(null);
    expect(day.shown()).toBeNull();
    expect(window.location.search).toBe('?mode=swipe');
    expect(window.history.length).toBe(entries);
  });
});
