// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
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
  vi.unstubAllGlobals();
  vi.clearAllMocks();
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

  it('4.8 loads it by itself once there is a connection, and only while it is shown', async () => {
    const { unmount } = render(await OfflinePage());
    expect(reload).not.toHaveBeenCalled();
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(reload).toHaveBeenCalledTimes(1);
    unmount();
    window.dispatchEvent(new Event('online'));
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
