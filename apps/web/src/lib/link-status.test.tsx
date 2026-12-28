import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { pagesOnTheirWay } from '../test/link';
import { BackLink } from './back-link';
import { LinkIcon, LinkLabel } from './link-status';

// What a link shows from the press until its page arrives (PERF-N-004). That Next.js says so at
// once is proved in the browser (e2e/shell.spec.ts), with the server's answer held back.

vi.mock('next/link', () => import('../test/link'));

const html = (node: ReactNode) => renderToStaticMarkup(<>{node}</>);
const SPINNER = '<span class="ui-spinner" aria-hidden="true"></span>';

describe('PERF-N-004 a pressed link says that its page is on its way', () => {
  it('PERF-N-004 by a spinner where its icon was, or by the spinner alone', () => {
    const icon = () => html(<LinkIcon>icon</LinkIcon>);
    expect(icon()).toBe('icon');
    expect(html(<LinkIcon />)).toBe('');
    pagesOnTheirWay();
    expect(icon()).toBe(SPINNER);
    expect(html(<LinkIcon />)).toBe(SPINNER);
  });

  it('PERF-N-004 by a spinner over a button’s label, which stays the link’s name', () => {
    const label = () => html(<LinkLabel>See your classes</LinkLabel>);
    const words = '<span class="ui-button__label">See your classes</span>';
    expect(label()).toBe(words);
    pagesOnTheirWay();
    expect(label()).toBe(`${words}<span class="ui-button__overlay">${SPINNER}</span>`);
  });

  it('PERF-N-004 so does the way back', () => {
    const back = () => html(<BackLink href="/app/settings" label="All settings" />);
    expect(back()).toContain('<svg');
    pagesOnTheirWay();
    expect(back()).toContain(`${SPINNER}</span><span class="ui-button__label">All settings</span>`);
    expect(back()).not.toContain('<svg');
  });
});
