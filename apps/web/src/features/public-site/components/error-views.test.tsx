// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { errorCopy } from '../copy-server';
import { ErrorCopyProvider } from './error-copy';
import { NotFoundScreen } from './not-found-screen';
import { PublicError } from './public-error';

// PUB-F-002: the 404 (Phosphate, sad, "This page doesn't exist", Home and Help) and the 500 with
// its error code.

vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('next/link', () => import('../../../test/link'));
const sentry = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('../../../lib/sentry/report', () => sentry);
afterEach(cleanup);

describe('PUB-F-002 the 404 page', () => {
  it('PUB-F-002 says the page does not exist and links Home and Help', async () => {
    const { container } = render(await NotFoundScreen());
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe("This page doesn't exist");
    expect(screen.getByRole('link', { name: 'Go to the home page' }).getAttribute('href')).toBe(
      '/',
    );
    expect(screen.getByRole('link', { name: 'Get help' }).getAttribute('href')).toBe('/help');
    expect(container.querySelector('.ui-mascot--phosphate')).not.toBeNull();
  });
});

describe('PUB-F-002 the 500 page', () => {
  it('PUB-F-002 shows SYS-500 with its help link, retries, and reports the error once', async () => {
    const reset = vi.fn();
    const error = new Error('boom');
    render(
      <ErrorCopyProvider copy={await errorCopy()}>
        <PublicError error={error} reset={reset} />
      </ErrorCopyProvider>,
    );
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Something went wrong');
    expect(screen.getByText(/SYS-500/u)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Report this problem' }).getAttribute('href')).toBe(
      '/help/errors/SYS-500',
    );
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }));
    expect(reset).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => {
      expect(sentry.reportError).toHaveBeenCalledWith(error, 'SYS-500');
    });
  });

  it('9.12 without its words it still shows the code, never a blank page', () => {
    render(<PublicError error={new Error('x')} reset={vi.fn()} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('SYS-500');
  });
});
