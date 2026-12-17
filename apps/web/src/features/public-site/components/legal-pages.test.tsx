// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LegalPage } from './legal-page';

// PUB-F-002: /privacy and /terms show their docs/legal templates under one h1, with the date of
// the version a sign-up accepts, as plain HTML.

vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('../../../lib/legal', () => ({ TERMS_VERSION: '2026-12-17' }));
afterEach(cleanup);

describe('PUB-F-002 the privacy and terms pages', () => {
  it('PUB-F-002 the privacy page shows the policy under its h1 and version date', async () => {
    const { container } = render(await LegalPage({ name: 'privacy' }));
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual([
      'Privacy policy',
    ]);
    expect(screen.getByText('Last updated 17 Dec 2026')).toBeTruthy();
    const sections = screen.getAllByRole('heading', { level: 2 });
    expect(sections.map((h) => h.textContent)).toContain('Cookies and storage on your device');
    expect(sections.find((h) => h.textContent === 'Your rights')?.id).toBe('your-rights');
    expect(container.querySelector('main#main')).not.toBeNull();
    expect(container.querySelector('code')?.textContent).toBe('sb-…-auth-token');
    // The policy's "#" title isn't shown twice.
    expect(container.textContent.match(/Privacy policy/gu)).toHaveLength(1);
  });

  it('PUB-F-002 the terms page links to the privacy policy', async () => {
    render(await LegalPage({ name: 'terms' }));
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual([
      'Terms of use',
    ]);
    const links = screen.getAllByRole('link', { name: 'privacy policy' });
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/privacy', '/privacy']);
  });
});
