// @vitest-environment jsdom
import { userPreferencesDefaults } from '@attendo/db';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { DeviceReader } from '../sync/device-followers';
import { readAppearance } from './appearance';
import { parseHomeLayout, storedHomeText } from './home-layout';
import { followPreferences } from './preferences';
import { usePreferences } from './use-preferences';
import type { Preferences } from './watch-preferences';

// The preferences row (6.1), followed by the shell and by a screen that changes it. That a change
// before then would cost the student their other settings is integration/home.test.ts's.

vi.mock('../sync/sync-provider', () => ({
  useDeviceSync: () => ({ userId: 'user-1', generation: 0 }),
}));
const sentry = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('../sentry/report', () => sentry);
const reader = vi.hoisted(() => ({
  watchPreferences: vi.fn<DeviceReader<Preferences>>(() => () => undefined),
}));
vi.mock('./watch-preferences', () => reader);

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

/** The reader that follows now, the `times`th on this page. */
async function reading(times: number) {
  await vi.waitFor(() => {
    expect(reader.watchPreferences).toHaveBeenCalledTimes(times);
  });
  const [, , tell, fail] = reader.watchPreferences.mock.lastCall ?? [];
  if (!tell || !fail) throw new Error('Nothing reads the row.');
  return { tell, fail };
}

it('SET-F-010 HOME-F-002 9.12 the shell and the screen read the row once between them, and one "Try again" is for both', async () => {
  const { result } = renderHook(usePreferences);
  const stop = followPreferences('user-1', 0);
  const before = [readAppearance(), storedHomeText()];
  expect(result.current.state).toBe('loading');

  const error = new Error('Internal error opening backing store');
  const first = await reading(1);
  act(() => {
    first.fail(error);
  });
  if (result.current.state !== 'failed') throw new Error('The screen says nothing of it.');
  await vi.waitFor(() => {
    expect(sentry.reportError).toHaveBeenCalledExactlyOnceWith(error, 'SYS-900');
  });
  act(result.current.retry);
  expect(result.current.state).toBe('loading');
  // What the copies say holds until the row is known.
  expect([readAppearance(), storedHomeText()]).toEqual(before);

  const second = await reading(2);
  const row: Preferences = {
    ...userPreferencesDefaults(),
    theme: 'dark',
    home_layout: { order: ['exams'], hidden: [] },
    deleted_at: null,
  };
  act(() => {
    second.tell(row);
  });
  expect(result.current).toEqual({ state: 'ready', value: row });
  expect(readAppearance().theme).toBe('dark');
  expect(parseHomeLayout(storedHomeText(), 'user-1')).toEqual(row.home_layout);
  stop();
});
