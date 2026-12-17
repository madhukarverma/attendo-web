// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { helpContent, helpQuestions } from '../help-content';
import { HelpCenter, type HelpSearchCopy } from './help-center';

// PUB-F-002: the help page's search box. Every question is in the page; typing keeps the ones
// that match and says how many, in a status line screen readers announce.

vi.mock('next-intl/server', () => import('../../../test/intl'));
afterEach(cleanup);

const copy: HelpSearchCopy = {
  label: 'Search help',
  matches: Array.from({ length: 30 }, (_, count) => {
    if (count === 0) return 'No answers match.';
    return count === 1 ? '1 answer matches' : `${String(count)} answers match`;
  }),
};

async function renderCenter() {
  const content = await helpContent();
  render(<HelpCenter topics={content.topics} copy={copy} />);
  return { content, user: userEvent.setup() };
}

describe('PUB-F-002 the help search box', () => {
  it('PUB-F-002 shows every topic and question before anything is typed', async () => {
    const { content } = await renderCenter();
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(content.topics.length);
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(
      helpQuestions(content).length,
    );
    expect(screen.getByRole('search')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('PUB-F-002 keeps only the questions that match and counts them', async () => {
    const { user } = await renderCenter();
    await user.type(screen.getByRole('searchbox', { name: 'Search help' }), 'delete account');
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'How do I delete my account?',
    ]);
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Your data and privacy',
    ]);
    expect(screen.getByRole('status').textContent).toBe('1 answer matches');

    await user.clear(screen.getByRole('searchbox'));
    await user.type(screen.getByRole('searchbox'), 'offline');
    const count = screen.getAllByRole('heading', { level: 3 }).length;
    expect(count).toBeGreaterThan(1);
    expect(screen.getByRole('status').textContent).toBe(`${String(count)} answers match`);
  });

  it('9.12 says so when nothing matches, and shows everything again once cleared', async () => {
    const { content, user } = await renderCenter();
    await user.type(screen.getByRole('searchbox'), 'zebra');
    expect(screen.queryAllByRole('heading', { level: 3 })).toHaveLength(0);
    expect(screen.getByRole('status').textContent).toBe('No answers match.');
    await user.clear(screen.getByRole('searchbox'));
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(
      helpQuestions(content).length,
    );
  });
});
