// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AcademicsLoading } from './academics-loading';

// Spec 9.12 for Settings › Academics while the server reads: busy and "Loading" at once, the
// skeleton only after 150 ms, the slow note after 10 seconds (the CSS delays themselves are
// proved by onboarding's loading-view test).

vi.mock('next-intl/server', () => import('../../../test/intl'));
afterEach(cleanup);

describe('ONB-F-006 9.12 Settings › Academics while it loads', () => {
  it('9.12 is busy and says "Loading" at once', async () => {
    render(await AcademicsLoading());
    expect(screen.getByTestId('academics-skeleton').getAttribute('aria-busy')).toBe('true');
    expect(screen.getByText('Loading').closest('[role="status"]')).toBeTruthy();
  });

  it('9.12 shows the skeleton after 150 ms and the slow note after 10 s', async () => {
    render(await AcademicsLoading());
    expect(screen.getByTestId('academics-skeleton').className).toContain('reveal-after-150ms');
    expect(screen.getByText('Still loading. Check your connection.').className).toContain(
      'reveal-after-10s',
    );
  });
});
