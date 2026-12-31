// @vitest-environment jsdom
import type { HomeLayout } from '@attendo/db';
import { act, cleanup, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { forgetHomeLayout, mirrorHomeLayout } from '../../../lib/appearance/home-layout';
import { HomeCards } from './home-cards';

// Spec 8.3, HOME-F-002: Home's cards in the order of `home_layout`, each hideable. Where the layout
// comes from is home-layout.test.ts's, and from another device integration/home.test.ts's.

const home = (
  <HomeCards
    cards={{ attendance: <p>Attendance</p>, next_class: <p>Next class</p>, exams: <p>Exams</p> }}
  />
);

/** The cards that show: what waits for the first pull is still transparent (globals.css). */
const shown = () =>
  screen
    .queryAllByRole('paragraph')
    .filter((card) => card.closest('.reveal-after-10s') === null)
    .map((card) => card.textContent);

/** The student's row says this. */
function layout(next: HomeLayout) {
  act(() => {
    mirrorHomeLayout(next);
  });
}

afterEach(() => {
  cleanup();
  forgetHomeLayout();
});

describe('8.3 Home’s cards', () => {
  it('HOME-F-002 are in the student’s own order, without those they hide', () => {
    layout({ order: ['exams', 'attendance', 'next_class'], hidden: ['attendance'] });
    render(home);
    expect(shown()).toEqual(['Exams', 'Next class']);
    layout({ order: ['exams', 'attendance', 'next_class'], hidden: [] });
    expect(shown()).toEqual(['Exams', 'Attendance', 'Next class']);
  });

  it('HOME-F-002 a card that their layout doesn’t name comes last; one that isn’t built yet is left out', () => {
    layout({ order: ['board', 'next_class'], hidden: [] });
    render(home);
    expect(shown()).toEqual(['Next class', 'Attendance', 'Exams']);
  });

  it('HOME-U-001 on a new device only Attendance shows until the layout is here', () => {
    render(home);
    expect(shown()).toEqual(['Attendance']);
    expect(screen.getByText('Exams').closest('.reveal-after-10s')).not.toBeNull();
    layout({ order: ['next_class', 'attendance', 'exams'], hidden: ['exams'] });
    expect(shown()).toEqual(['Next class', 'Attendance']);
  });

  it('HOME-F-002 in the page’s HTML the pre-paint script places each card; then they are in order', () => {
    layout({ order: ['exams', 'attendance', 'next_class'], hidden: ['next_class'] });
    const container = document.body.appendChild(document.createElement('div'));
    container.innerHTML = renderToString(home);
    const styles = [...container.querySelectorAll('p')].map((card) => [
      card.textContent,
      card.parentElement?.getAttribute('style'),
    ]);
    expect(styles).toEqual([
      ['Attendance', 'display:var(--home-attendance, block);order:var(--home-attendance-place, 0)'],
      ['Next class', 'display:var(--home-next_class, none);order:var(--home-next_class-place, 0)'],
      ['Exams', 'display:var(--home-exams, none);order:var(--home-exams-place, 0)'],
    ]);
    render(home, { container, hydrate: true });
    expect(shown()).toEqual(['Exams', 'Attendance']);
    expect(container.querySelector('[style]:not([style=""])')).toBeNull();
  });
});
