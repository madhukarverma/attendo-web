// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appearanceCopy } from '../copy-server';

// Settings › Appearance (SET-F-010, SET-F-030): a choice applies at once on this device and is
// saved to the preferences row; under reduced motion the default shows as None, and Apple picked
// here wins.

vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('../../../lib/sync/sync-provider', () => ({ useDeviceSync: () => ({ userId: 'user-1' }) }));
const row = vi.hoisted(() => ({ state: 'ready', retry: vi.fn() }));
vi.mock('../../../lib/appearance/use-preferences', () => ({ usePreferences: () => ({ ...row }) }));
const store = vi.hoisted(() => ({ savePreferences: vi.fn(() => Promise.resolve()) }));
vi.mock('../../../lib/appearance/device-preferences', () => store);
const sentry = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('../../../lib/sentry/report', () => sentry);

const { AppearanceForm } = await import('./appearance-form');
const copy = await appearanceCopy();

let reduced = false;
beforeEach(() => {
  reduced = false;
  row.state = 'ready';
  window.matchMedia = vi.fn((query: string) => ({
    matches: query === '(prefers-reduced-motion: reduce)' && reduced,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.clearAllMocks();
});

function stored() {
  return JSON.parse(window.localStorage.getItem('attendo-appearance') ?? 'null') as unknown;
}

function group(name: string) {
  return screen.getByRole('radiogroup', { name });
}

function checked(name: string): string | undefined {
  return (
    within(group(name))
      .getAllByRole('radio')
      .find((radio) => (radio as HTMLInputElement).checked)
      ?.closest('label')?.textContent ?? undefined
  );
}

describe('SET-F-010 SET-F-030 Settings › Appearance', () => {
  it('D3 shows Match device and Apple before any choice, each explained', () => {
    render(<AppearanceForm copy={copy} />);
    expect(checked('Theme')).toBe('Match device');
    expect(checked('Motion')).toBe('Apple');
    expect(group('Theme').getAttribute('aria-describedby')).toBeTruthy();
    const hint = document.getElementById(group('Theme').getAttribute('aria-describedby') ?? '');
    expect(hint?.textContent).toBe(copy.theme.hint);
    expect(screen.queryByText(copy.motion.reduced)).toBeNull();
  });

  it('SET-F-010 9.12 nothing can be picked before this page knows the student’s row', () => {
    row.state = 'loading';
    const { rerender } = render(<AppearanceForm copy={copy} />);
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Theme' })).toBeDefined();
    expect(screen.getByText('Loading').getAttribute('role')).toBe('status');
    row.state = 'ready';
    rerender(<AppearanceForm copy={{ ...copy }} />);
    expect(screen.getAllByRole('radio')).toHaveLength(5);
    expect(screen.queryByText('Loading')).toBeNull();
  });

  it('SET-F-010 9.12 SYS-900 a device that can’t read the row says so, and tries again', async () => {
    row.state = 'failed';
    const { container } = render(<AppearanceForm copy={copy} />);
    expect(screen.getByRole('alert').textContent).toContain('SYS-900');
    expect(container.querySelector('.ui-skeleton')).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.queryByText('Loading')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(row.retry).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Theme' }));
  });

  it('SET-F-010 a theme applies at once, then is saved', async () => {
    render(<AppearanceForm copy={copy} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(stored()).toEqual({ theme: 'dark', motion: null, appleHere: false });
    expect(checked('Theme')).toBe('Dark');
    await vi.waitFor(() => {
      expect(store.savePreferences).toHaveBeenCalledWith('user-1', { theme: 'dark' });
    });
  });

  it('SET-F-030 reduced motion shows None by default and says why; Apple picked here wins', async () => {
    reduced = true;
    render(<AppearanceForm copy={copy} />);
    expect(checked('Motion')).toBe('None');
    expect(screen.getByText(copy.motion.reduced)).toBeTruthy();
    await userEvent.click(screen.getByRole('radio', { name: 'Apple' }));
    expect(checked('Motion')).toBe('Apple');
    expect(stored()).toEqual({ theme: 'system', motion: 'apple', appleHere: true });
    await vi.waitFor(() => {
      expect(store.savePreferences).toHaveBeenCalledWith('user-1', { motion_mode: 'apple' });
    });
  });

  it('SET-F-030 None is saved as the choice', async () => {
    render(<AppearanceForm copy={copy} />);
    await userEvent.click(screen.getByRole('radio', { name: 'None' }));
    expect(stored()).toEqual({ theme: 'system', motion: 'none', appleHere: false });
    await vi.waitFor(() => {
      expect(store.savePreferences).toHaveBeenCalledWith('user-1', { motion_mode: 'none' });
    });
  });

  it('follows a change from elsewhere (another tab or a pull)', () => {
    render(<AppearanceForm copy={copy} />);
    act(() => {
      window.localStorage.setItem(
        'attendo-appearance',
        JSON.stringify({ theme: 'light', motion: 'none', appleHere: false }),
      );
      window.dispatchEvent(new StorageEvent('storage', { key: 'attendo-appearance' }));
    });
    expect(checked('Theme')).toBe('Light');
    expect(checked('Motion')).toBe('None');
  });

  it('SYS-900 a save that fails is reported and shown; the choice stays applied here', async () => {
    const failure = new Error('quota');
    store.savePreferences.mockRejectedValueOnce(failure);
    render(<AppearanceForm copy={copy} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Light' }));
    expect((await screen.findByRole('alert')).textContent).toContain('(SYS-900)');
    await vi.waitFor(() => {
      expect(sentry.reportError).toHaveBeenCalledWith(failure, 'SYS-900');
    });
    expect(checked('Theme')).toBe('Light');
  });
});
