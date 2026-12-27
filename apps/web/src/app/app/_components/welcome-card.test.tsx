// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { showsWelcome } from '../../../lib/routing/welcome';
import { WelcomeCard } from './welcome-card';

// Spec 8.2: onboarding's finish opens /app?welcome=1, and Home shows a one-time welcome card.

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

function renderCard() {
  return render(
    <main>
      <h1 tabIndex={-1}>Home</h1>
      <WelcomeCard title="You're all set" text="Saved." dismissLabel="Got it" />
    </main>,
  );
}

describe('8.2 the one-time welcome card', () => {
  it('8.2 Home shows it only for the finish parameter', () => {
    expect(showsWelcome({ welcome: '1' })).toBe(true);
    expect(showsWelcome({})).toBe(false);
    expect(showsWelcome({ welcome: ['1', '1'] })).toBe(false);
    expect(showsWelcome({ welcome: 'yes' })).toBe(false);
  });

  it('8.2 takes the parameter out of the address, so a reload never shows it again', () => {
    window.history.replaceState(null, '', '/app?welcome=1&tab=x#top');
    renderCard();
    expect(screen.getByRole('region', { name: "You're all set" })).toBeTruthy();
    expect(`${window.location.pathname}${window.location.search}${window.location.hash}`).toBe(
      '/app?tab=x#top',
    );
    expect(showsWelcome(Object.fromEntries(new URLSearchParams(window.location.search)))).toBe(
      false,
    );
  });

  it('9.7 the three mascots join on it, a drawing that says nothing', () => {
    renderCard();
    const drawing = screen.getByRole('region').querySelector('.ui-nucleotide');
    expect(drawing?.getAttribute('aria-hidden')).toBe('true');
    expect(drawing?.children).toHaveLength(3);
  });

  it('8.2 "Got it" puts it away and moves focus to the page heading', async () => {
    window.history.replaceState(null, '', '/app');
    renderCard();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Got it' }));
    expect(screen.queryByRole('region')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
  });
});
