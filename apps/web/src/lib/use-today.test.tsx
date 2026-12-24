// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useToday } from './use-today';

// Spec 0.6, Stage 2 clarification q: the college's date, which moves on at midnight with the page
// open.

beforeEach(() => {
  vi.useFakeTimers();
  // 23:58:30 in India, where the day ends 5½ hours before UTC's.
  vi.setSystemTime(new Date('2026-09-15T23:58:30+05:30'));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('0.6 today', () => {
  it("0.6 is the date in the college's time zone, unknown until the zone is", () => {
    const { result, rerender } = renderHook(({ zone }) => useToday(zone), {
      initialProps: { zone: null as string | null },
    });
    expect(result.current).toBeNull();
    rerender({ zone: 'Asia/Kolkata' });
    expect(result.current).toBe('2026-09-15');
    rerender({ zone: 'Pacific/Auckland' });
    expect(result.current).toBe('2026-09-16');
  });

  it('0.6 moves on within a minute of midnight', () => {
    const { result } = renderHook(() => useToday('Asia/Kolkata'));
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(result.current).toBe('2026-09-15');
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(result.current).toBe('2026-09-16');
  });

  it('0.6 is looked at again when the student comes back to the tab, and no more once it goes', () => {
    const { result, unmount } = renderHook(() => useToday('Asia/Kolkata'));
    // A phone in a pocket: its timers stood still overnight.
    vi.setSystemTime(new Date('2026-09-16T08:00:00+05:30'));
    expect(result.current).toBe('2026-09-15');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(result.current).toBe('2026-09-16');
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
