// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { pagesOnTheirWay } from '../../../test/link';

// The settings pages (spec 8.12): the list of sections built so far, a section's page with its
// way back, one still to come, and Account's "Signed in as".

vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('next/link', () => import('../../../test/link'));
const session = vi.hoisted(() => {
  const state: { email: string | undefined } = { email: 'student@example.com' };
  return state;
});
vi.mock('../../../lib/supabase/server', () => ({
  createSupabaseServerClient: () =>
    Promise.resolve({
      auth: {
        getClaims: () =>
          Promise.resolve({ data: { claims: { sub: 'user-1', email: session.email } } }),
      },
    }),
}));
vi.mock('./account-actions', () => ({ AccountActions: () => <p>account actions</p> }));
vi.mock('./appearance-form', () => ({ AppearanceForm: () => <p>appearance form</p> }));

const { SettingsScreen } = await import('./settings-screen');
const { SectionScreen, SectionSoon } = await import('./section-screen');
const { AccountScreen } = await import('./account-screen');
const { AppearanceScreen } = await import('./appearance-screen');

afterEach(cleanup);

/** A section screen's tree, with its async SectionScreen resolved (as the server would). */
async function resolveSection(tree: ReactElement): Promise<ReactElement> {
  const props = tree.props as { section: 'appearance'; children: ReactNode };
  return SectionScreen(props);
}

describe('8.12 the settings pages', () => {
  it('lists the sections built so far, each opening its page, and says the rest are coming', async () => {
    render(await SettingsScreen());
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Settings');
    const links = screen.getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/app/settings/academics',
      '/app/settings/appearance',
      '/app/settings/account',
    ]);
    expect(links[0]?.textContent).toContain('College, programme, semester and subjects');
    expect(links[1]?.textContent).toContain('Theme and motion');
    expect(screen.getByText(/arrive in later updates/)).toBeTruthy();
  });

  it('PERF-N-004 a pressed section says that its page is on its way', async () => {
    pagesOnTheirWay();
    render(await SettingsScreen());
    for (const link of screen.getAllByRole('link')) {
      expect(link.querySelector('.ui-spinner')).not.toBeNull();
      expect(link.querySelector('svg')).toBeNull();
    }
  });

  it('a section page has one h1, a way back to all settings, and its content', async () => {
    render(await resolveSection(await AppearanceScreen()));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Appearance');
    expect(screen.getByRole('link', { name: 'All settings' }).getAttribute('href')).toBe(
      '/app/settings',
    );
    expect(screen.getByText('appearance form')).toBeTruthy();
    expect(document.querySelector('main#main')).not.toBeNull();
  });

  it('9.12 a section still to come says so plainly', async () => {
    render(await resolveSection(await SectionSoon({ section: 'privacy' })));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Privacy');
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Coming in a later update');
  });

  it('AUTH-F-006 Account says who is signed in, then the ways to sign out', async () => {
    render(await resolveSection(await AccountScreen()));
    expect(screen.getByText('Signed in as student@example.com')).toBeTruthy();
    expect(screen.getByText('account actions')).toBeTruthy();
    cleanup();
    session.email = undefined;
    render(await resolveSection(await AccountScreen()));
    expect(screen.queryByText(/Signed in as/)).toBeNull();
  });
});
