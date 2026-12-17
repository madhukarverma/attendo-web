// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Release } from '../changelog';
import { ChangelogPage } from './changelog-page';

// PUB-F-002, spec 10: /changelog shows each release under its version, newest first, with its
// changes grouped by kind, as plain HTML; before the first release it says one is coming.

const file = vi.hoisted(() => ({ releases: [] as Release[] }));
vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('../changelog', () => ({ readChangelog: () => Promise.resolve(file.releases) }));
afterEach(cleanup);

describe('PUB-F-002 the changelog page', () => {
  it('PUB-F-002 shows each release under its version, its changes grouped by kind', async () => {
    file.releases = [
      {
        version: '0.2.0',
        groups: [
          {
            kind: 'minor',
            changes: [
              [
                { kind: 'text', text: 'A ' },
                { kind: 'strong', text: 'new' },
                { kind: 'text', text: ' page.' },
              ],
            ],
          },
          { kind: 'patch', changes: [[{ kind: 'link', text: 'Help', href: '/help' }]] },
        ],
      },
      { version: '0.1.0', groups: [] },
    ];
    const { container } = render(await ChangelogPage());
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual([
      "What's new",
    ]);
    expect(
      screen.getByText('Every Attendo release, newest first, with what each one brought.'),
    ).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Version 0.2.0',
      'Version 0.1.0',
    ]);
    const newest = screen.getByRole('region', { name: 'Version 0.2.0' });
    expect(
      within(newest)
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(['New', 'Improvements and fixes']);
    expect(
      within(newest)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['A new page.', 'Help']);
    expect(newest.querySelector('strong')?.textContent).toBe('new');
    expect(within(newest).getByRole('link', { name: 'Help' }).getAttribute('href')).toBe('/help');
    const oldest = screen.getByRole('region', { name: 'Version 0.1.0' });
    expect(within(oldest).getByText('Changes behind the scenes only.')).toBeTruthy();
    expect(container.querySelector('main#main')).not.toBeNull();
  });

  it('PUB-F-002 says the first release is coming while there is none', async () => {
    file.releases = [];
    render(await ChangelogPage());
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe("What's new");
    expect(screen.getByText(/The first release is on its way/u)).toBeTruthy();
    expect(screen.queryAllByRole('heading', { level: 2 })).toEqual([]);
  });
});
