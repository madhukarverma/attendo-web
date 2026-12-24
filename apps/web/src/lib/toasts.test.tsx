// @vitest-environment jsdom
import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Toasts, useToast } from './toasts';

// Toasts for the app's screens (9.6): the kit's Toaster comes with the first screen that has a use
// for it (PERF-N-003), and a screen's toasts go with it. The kit is the real one, with sonner; its
// 5 seconds and its place on the page are proved in packages/ui.

const chunk = vi.hoisted(() => ({ asked: 0, missing: true }));
vi.mock('@attendo/ui/components/toast', (original) => {
  chunk.asked += 1;
  if (chunk.missing) throw new Error('the network dropped');
  return original();
});
const sentry = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('./sentry/report', () => sentry);

/** A screen that shows toasts. */
function openScreen() {
  const { result, unmount } = renderHook(() => useToast('marked'));
  return {
    leave: unmount,
    say: (...message: Parameters<typeof result.current>) => {
      act(() => {
        result.current(...message);
      });
    },
  };
}

beforeEach(() => {
  render(<Toasts label="Messages" />);
});
afterEach(cleanup);

describe('9.6 the app’s toasts', () => {
  it('9.6 load with the first screen that uses them, and again when that failed', async () => {
    await act(() => Promise.resolve());
    expect(chunk.asked).toBe(0);
    const { say } = openScreen();
    await waitFor(() => {
      expect(sentry.reportError).toHaveBeenCalledExactlyOnceWith(expect.any(Error), 'SYS-900');
    });
    expect(screen.queryByRole('region')).toBeNull();

    chunk.missing = false;
    say('Marked DSA present');
    expect(await screen.findByText('Marked DSA present')).toBeTruthy();
    expect(screen.getByRole('region', { name: /^Messages/u })).toBeTruthy();
  });

  it('9.6 each takes the place of the one before, with its own action', async () => {
    const [first, second] = [vi.fn(), vi.fn()];
    const { say } = openScreen();
    say('Marked DSA present', { label: 'Undo', onClick: first });
    await screen.findByText('Marked DSA present');
    say('Marked DSA absent', { label: 'Undo', onClick: second });
    await screen.findByText('Marked DSA absent');
    expect(screen.queryByText('Marked DSA present')).toBeNull();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Undo' }));
    expect(second).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(screen.queryByText('Marked DSA absent')).toBeNull();
    });
  });

  it('9.6 go when the student leaves the screen, also one still on its way', async () => {
    const { say, leave } = openScreen();
    say('Marked DSA present');
    await screen.findByText('Marked DSA present');
    leave();
    await waitFor(() => {
      expect(screen.queryByText('Marked DSA present')).toBeNull();
    });
    // Such as a save that ends only now.
    say('Marked OS absent');
    await act(() => new Promise((done) => setTimeout(done, 50)));
    expect(screen.queryByText('Marked OS absent')).toBeNull();
  });
});
