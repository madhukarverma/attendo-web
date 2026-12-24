// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OnboardingLoading } from './onboarding-loading';

// Spec 9.12: a skeleton only after 150 ms, so a fast load doesn't flash; after 10 seconds the
// note "Still loading. Check your connection." Both delays are CSS, so the view ships no
// JavaScript; the page says it's busy the whole time.

vi.mock('next-intl/server', () => import('../../../test/intl'));
afterEach(cleanup);

// Tests run from apps/web.
const css = readFileSync(path.join(process.cwd(), 'src/app/globals.css'), 'utf8');

/** The declarations of the rule for this selector alone in globals.css. */
function rule(selector: string): string {
  const start = css.indexOf(`\n\n${selector} {`);
  return start === -1 ? '' : css.slice(start, css.indexOf('}', start));
}

describe('9.12 the onboarding page while it loads', () => {
  it('9.12 is busy and says "Loading" at once, both words outside the busy part', async () => {
    render(await OnboardingLoading());
    expect(screen.getByTestId('onboarding-skeleton').getAttribute('aria-busy')).toBe('true');
    const words = screen.getAllByRole('status');
    expect(words.map((word) => word.textContent)).toEqual([
      'Loading',
      'Still loading. Check your connection.',
    ]);
    for (const word of words) expect(word.closest('[aria-busy="true"]')).toBeNull();
  });

  it('9.12 shows the skeleton after 150 ms and the slow note after 10 s', async () => {
    render(await OnboardingLoading());
    expect(screen.getByTestId('onboarding-skeleton').className).toContain('reveal-after-150ms');
    expect(screen.getByText('Still loading. Check your connection.').className).toContain(
      'reveal-after-10s',
    );
    expect(css).toContain('.reveal-after-150ms,\n.reveal-after-10s {\n  visibility: hidden;');
    expect(rule('.reveal-after-150ms')).toContain('animation-delay: 150ms;');
    expect(rule('.reveal-after-10s')).toContain('animation-delay: 10s;');
    expect(rule('@keyframes reveal')).toContain('visibility: visible;');
  });
});
