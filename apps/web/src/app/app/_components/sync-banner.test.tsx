// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

// The banner under the header (4.4.5, 4.4.9): what stops the student's changes from reaching the
// server, and what they can do about it.

vi.mock('next-intl/server', () => import('../../../test/intl'));
const sync = vi.hoisted(() => {
  const problem: { now: 'SYNC-202' | 'SYNC-204' | null } = { now: null };
  return { problem, retry: vi.fn(() => Promise.resolve()) };
});
vi.mock('../../../lib/sync/sync-provider', () => ({
  useDeviceSync: () => ({ retry: sync.retry }),
  useSyncProblem: () => sync.problem.now,
}));
const sentry = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('../../../lib/sentry/report', () => sentry);

const { shellCopy } = await import('./shell-copy-server');
const { SyncBanner } = await import('./sync-banner');
const copy = (await shellCopy()).sync;
const banner = <SyncBanner copy={copy} pathname="/app/classes" />;

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  sync.problem.now = null;
});

describe('4.4.5 the sync banner', () => {
  it('says nothing while nothing needs the student', () => {
    render(banner);
    expect(document.body.textContent).toBe('');
  });

  it('SYNC-204 says that changes were refused, and Retry sends them again', async () => {
    sync.problem.now = 'SYNC-204';
    const { rerender } = render(banner);
    expect(screen.getByRole('alert').textContent).toContain(
      "Some changes couldn't sync after several tries. (SYNC-204)",
    );
    expect(screen.getByRole('link', { name: 'Report this problem' }).getAttribute('href')).toBe(
      '/help/errors/SYNC-204',
    );
    let sent: () => void = () => undefined;
    sync.retry.mockReturnValueOnce(
      new Promise((resolve) => {
        sent = resolve;
      }),
    );
    const retry = screen.getByRole('button', { name: 'Retry' });
    await userEvent.click(retry);
    expect(retry.getAttribute('aria-busy')).toBe('true');
    await userEvent.click(retry);
    expect(sync.retry).toHaveBeenCalledTimes(1);
    sent();
    await vi.waitFor(() => {
      expect(retry.hasAttribute('aria-busy')).toBe(false);
    });

    // The note goes, and the keyboard goes on from where it was.
    sync.problem.now = null;
    rerender(<SyncBanner copy={copy} pathname="/app/classes" />);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement?.textContent).toBe('');
  });

  it('SYNC-204 stays when the changes could not be put back, and that is reported', async () => {
    sync.problem.now = 'SYNC-204';
    render(banner);
    const failure = new Error('no storage');
    sync.retry.mockRejectedValueOnce(failure);
    const retry = screen.getByRole('button', { name: 'Retry' });
    await userEvent.click(retry);
    await vi.waitFor(() => {
      expect(sentry.reportError).toHaveBeenCalledWith(failure, 'SYS-900');
    });
    expect(document.activeElement).toBe(retry);
    expect(retry.hasAttribute('aria-busy')).toBe(false);
  });

  it('SYNC-202 asks for a new sign-in, and comes back to this page', () => {
    sync.problem.now = 'SYNC-202';
    render(banner);
    expect(screen.getByRole('alert').textContent).toContain(
      'Your session expired. Sign in again to sync. (SYNC-202)',
    );
    expect(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe(
      '/sign-in?next=%2Fapp%2Fclasses',
    );
    expect(screen.queryByRole('button')).toBeNull();
  });
});
