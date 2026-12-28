// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OfflinePage } from './offline-page';

// 4.8, 9.12: the page that stands in for one that needs the internet. That the service worker
// answers with it is in e2e/offline.spec.ts.

vi.mock('next-intl/server', () => import('../../../test/intl'));

const reload = vi.fn();
beforeEach(() => {
  vi.stubGlobal('location', { reload });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  reload.mockClear();
});

describe('4.8 the offline page', () => {
  it('9.12 says what happened, and leads to the pages that open without a connection', async () => {
    const { container } = render(await OfflinePage());
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe("You're offline");
    expect(screen.getByRole('link', { name: 'Open Classes' }).getAttribute('href')).toBe(
      '/app/classes',
    );
    expect(container.querySelector('.ui-mascot--phosphate')).not.toBeNull();
  });

  it('4.8 loads the page that was asked for again on a press', async () => {
    render(await OfflinePage());
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('4.8 loads it by itself a second after the connection is back, or the student is', async () => {
    vi.useFakeTimers();
    const seen = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    const { unmount } = render(await OfflinePage());
    const online = () => window.dispatchEvent(new Event('online'));
    const looks = () => document.dispatchEvent(new Event('visibilitychange'));

    online();
    vi.advanceTimersByTime(999);
    expect(reload).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(reload).toHaveBeenCalledTimes(1);

    looks();
    vi.advanceTimersByTime(1000);
    expect(reload).toHaveBeenCalledTimes(2);
    looks();
    online();
    vi.advanceTimersByTime(1000);
    expect(reload).toHaveBeenCalledTimes(3);
    seen.mockReturnValue('hidden');
    looks();
    vi.advanceTimersByTime(1000);
    expect(reload).toHaveBeenCalledTimes(3);

    online();
    unmount();
    online();
    vi.advanceTimersByTime(1000);
    expect(reload).toHaveBeenCalledTimes(3);
  });

  it('4.8 a link pressed in that second comes first, however long its page takes', async () => {
    vi.useFakeTimers();
    render(await OfflinePage());
    window.dispatchEvent(new Event('online'));
    fireEvent.click(screen.getByRole('heading', { level: 1 }));
    vi.advanceTimersByTime(1000);
    expect(reload).toHaveBeenCalledTimes(1);

    window.dispatchEvent(new Event('online'));
    const link = screen.getByText('Open Classes');
    // jsdom opens no other page.
    link.addEventListener('click', (event) => {
      event.preventDefault();
    });
    fireEvent.click(link);
    vi.advanceTimersByTime(60_000);
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
