// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Landing } from './landing';
import { SiteFooter } from './site-footer';
import { SiteHeader } from './site-header';

// PUB-F-001 (10.1): the landing page's sections in order, one h1, the two calls to action, and
// mascots that only decorate (PUB-N-010).

vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('next/link', () => import('../../../test/link'));
afterEach(cleanup);

describe('PUB-F-001 the landing page', () => {
  it('PUB-F-001 has one h1, the hero line, and Get started and Sign in', async () => {
    render(await Landing());
    const h1 = screen.getAllByRole('heading', { level: 1 });
    expect(h1).toHaveLength(1);
    expect(h1[0]?.textContent).toBe('Know exactly how many classes you can miss.');
    const hero = screen.getByRole('region', {
      name: 'Know exactly how many classes you can miss.',
    });
    expect(
      within(hero).getByRole('link', { name: "Get started, it's free" }).getAttribute('href'),
    ).toBe('/sign-up');
    expect(within(hero).getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe(
      '/sign-in',
    );
  });

  it('PUB-F-001 shows how it works in three steps, five features, the privacy promise and a last call', async () => {
    render(await Landing());
    const how = screen.getByRole('region', { name: 'How it works' });
    expect(within(how).getAllByRole('listitem')).toHaveLength(3);
    const features = screen.getByRole('region', { name: 'Everything your semester needs' });
    expect(
      within(features)
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent),
    ).toEqual([
      'Class groups',
      'Timetable and calendar',
      'Tasks and focus',
      'Grades with SGPA and CGPA',
      'Works offline, installs like an app',
    ]);
    // What isn't there yet says so.
    for (const [name, later] of [
      ['Class groups', 1],
      ['Timetable and calendar', 0],
      ['Tasks and focus', 1],
      ['Grades with SGPA and CGPA', 1],
      ['Works offline, installs like an app', 0],
    ] as const) {
      const feature = screen.getByRole('region', { name });
      expect(within(feature).queryAllByText('Arrives in a later update')).toHaveLength(later);
    }
    const privacy = screen.getByRole('region', { name: 'Your data stays yours' });
    expect(
      within(privacy).getByRole('link', { name: 'Read the privacy policy' }).getAttribute('href'),
    ).toBe('/privacy');
    const last = screen.getByRole('region', { name: 'Ready for your next class?' });
    expect(within(last).getByRole('link').getAttribute('href')).toBe('/sign-up');
  });

  it('PUB-N-010 every drawing is decorative and hidden from screen readers', async () => {
    const { container } = render(await Landing());
    const drawings = container.querySelectorAll('svg');
    // The mascots of what comes later: three for class groups, one each for tasks and grades.
    expect(drawings).toHaveLength(5);
    for (const svg of drawings) expect(svg.closest('[aria-hidden="true"]')).not.toBeNull();
  });
});

describe('PUB-F-001 the public pages frame', () => {
  it('PUB-F-001 DS-F-001 the header links the wordmark home and offers Sign in', async () => {
    render(await SiteHeader());
    expect(screen.getByRole('link', { name: 'Attendo home' }).textContent).toBe('attendo');
    expect(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe('/sign-in');
  });

  it('PUB-F-001 the footer links About, Privacy, Terms, Help and What is new', async () => {
    render(await SiteFooter());
    const nav = screen.getByRole('navigation', { name: 'Site' });
    expect(
      within(nav)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toEqual(['/about', '/privacy', '/terms', '/help', '/changelog']);
  });
});
