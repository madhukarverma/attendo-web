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

vi.hoisted(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'ci-placeholder-anon-key-not-a-secret');
});
vi.mock('next-intl/server', () => import('../test/intl'));
vi.mock('next/link', () => import('../test/link'));
const sentry = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('./sentry/report', () => sentry);

const publicWords = await errorCopy();
const appWords = (await shellCopy()).error;
const online = vi.spyOn(navigator, 'onLine', 'get');
beforeEach(() => {
  vi.clearAllMocks();
  online.mockReturnValue(true);
});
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

const home = () => document.querySelector('a[href="/"]');
const report = () => screen.getByRole('link', { name: 'Report this problem' }).getAttribute('href');
const tryAgain = () => screen.getByRole('button', { name: 'Try again' });

/** The reports sent by now: the module that sends them loads with the first. */
async function reports() {
  await vi.dynamicImportSettled();
  return sentry.reportError.mock.calls;
}

describe('PUB-F-002 a page that failed', () => {
  it("PUB-F-002 the server's error is SYS-500, with its help link and a way home", async () => {
    const error = serverError();
    const { again } = show(error);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Something went wrong');
    expect(screen.getByRole('alert').textContent).toContain(
      "Something went wrong on our side. We've been notified. (SYS-500)",
    );
    expect(report()).toBe('/help/errors/SYS-500');
    expect(home()?.textContent).toBe('Go to the home page');
    again();
    expect(await reports()).toEqual([[error, 'SYS-500']]);
  });

  it("SYS-900 an error of the page's own says so, never its own text", async () => {
    const error = new RangeError('Invalid time zone');
    show(error);
    expect(screen.getByRole('alert').textContent).toContain(
      'Something unexpected happened. (SYS-900)',
    );
    expect(screen.queryByText(/time zone/u)).toBeNull();
    expect(report()).toBe('/help/errors/SYS-900');
    expect(await reports()).toEqual([[error, 'SYS-900']]);
  });

  it.each([
    ["the server's", serverError()],
    ["the page's own, such as a script that never came", new Error('Failed to load a chunk')],
  ])('9.12 Try again asks the server for the page, whose error it was: %s', async (_, error) => {
    const { reset, retry } = show(error);
    await userEvent.click(tryAgain());
    expect(retry).toHaveBeenCalledOnce();
    expect(reset).not.toHaveBeenCalled();
  });

  it('9.12 Try again without a connection draws the page, and never leaves the app', async () => {
    online.mockReturnValue(false);
    const { reset, retry } = show(serverError());
    await userEvent.click(tryAgain());
    expect(reset).toHaveBeenCalledOnce();
    expect(retry).not.toHaveBeenCalled();
  });

  it('9.12 one press asks once: the button waits for the page', async () => {
    const { retry } = show(serverError());
    retry.mockReturnValue(new Promise(() => undefined));
    await userEvent.click(tryAgain());
    expect(tryAgain().getAttribute('aria-busy')).toBe('true');
    await userEvent.click(tryAgain());
    expect(retry).toHaveBeenCalledOnce();
  });

  it('9.12 in the app it points at the other screens, not at the public home page', () => {
    show(new Error('x'), appWords);
    expect(
      screen.getByText("This screen couldn't be shown. Try again, or open another one."),
    ).toBeTruthy();
    expect(tryAgain()).toBeTruthy();
    expect(home()).toBeNull();
  });

  it('9.12 without its words it still shows the code, never a blank page', () => {
    render(<ErrorScreen error={serverError()} reset={vi.fn()} retry={vi.fn()} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('SYS-500');
  });
});
