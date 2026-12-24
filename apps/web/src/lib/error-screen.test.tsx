// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { shellCopy } from '../app/app/_components/shell-copy-server';
import { errorCopy } from '../features/public-site/copy-server';
import { ErrorCopyProvider, type ErrorCopy } from './error-copy';
import { ErrorScreen } from './error-screen';

// What stands in for a page that failed (PUB-F-002, 9.12): its code, the help link and "Try
// again", in the public pages' words with a way home, and in the app's, whose navigation stays.

vi.mock('next-intl/server', () => import('../test/intl'));
vi.mock('next/link', () => import('../test/link'));
const sentry = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('./sentry/report', () => sentry);

const publicWords = await errorCopy();
const appWords = (await shellCopy()).error;
beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

/** What Next.js hands to error.tsx when the server couldn't make the page. */
const serverError = () => Object.assign(new Error('Server Components'), { digest: '1234' });

function show(error: unknown, words: ErrorCopy = publicWords) {
  const reset = vi.fn();
  const retry = vi.fn();
  const view = () => (
    <ErrorCopyProvider copy={words}>
      <ErrorScreen error={error} reset={reset} retry={retry} />
    </ErrorCopyProvider>
  );
  const { rerender } = render(view());
  return {
    reset,
    retry,
    again: () => {
      rerender(view());
    },
  };
}

const home = () => screen.queryByRole('link', { name: 'Go to the home page' });
const report = () => screen.getByRole('link', { name: 'Report this problem' }).getAttribute('href');

describe('PUB-F-002 a page that failed', () => {
  it("PUB-F-002 the server's error is SYS-500: Try again asks the server for the page", async () => {
    const error = serverError();
    const { reset, retry, again } = show(error);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Something went wrong');
    expect(screen.getByRole('alert').textContent).toContain(
      "Something went wrong on our side. We've been notified. (SYS-500)",
    );
    expect(report()).toBe('/help/errors/SYS-500');
    expect(home()?.getAttribute('href')).toBe('/');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledOnce();
    expect(reset).not.toHaveBeenCalled();
    again();
    await vi.waitFor(() => {
      expect(sentry.reportError).toHaveBeenCalledExactlyOnceWith(error, 'SYS-500');
    });
  });

  it("SYS-900 the page's own error is drawn again without the server, so offline too", async () => {
    const error = new RangeError('Invalid time zone');
    const { reset, retry } = show(error);
    expect(screen.getByRole('alert').textContent).toContain(
      'Something unexpected happened. (SYS-900)',
    );
    expect(report()).toBe('/help/errors/SYS-900');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(reset).toHaveBeenCalledOnce();
    expect(retry).not.toHaveBeenCalled();
    await vi.waitFor(() => {
      expect(sentry.reportError).toHaveBeenCalledExactlyOnceWith(error, 'SYS-900');
    });
  });

  it('9.12 in the app it points at the other screens, not at the public home page', () => {
    show(new Error('x'), appWords);
    expect(
      screen.getByText("This screen couldn't be shown. Try again, or open another one."),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(home()).toBeNull();
  });

  it('9.12 without its words it still shows the code, never a blank page', () => {
    render(<ErrorScreen error={serverError()} reset={vi.fn()} retry={vi.fn()} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('SYS-500');
  });
});
