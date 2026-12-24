// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NotFoundScreen } from './not-found-screen';

// PUB-F-002: the 404 (Phosphate, sad, "This page doesn't exist", Home and Help). The 500 is
// lib/error-screen.tsx.

vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('next/link', () => import('../../../test/link'));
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
