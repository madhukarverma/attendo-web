// @vitest-environment jsdom
import type { HomeLayout } from '@attendo/db';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DeviceReader } from '../../../lib/sync/use-device-data';
import { HomeCards } from './home-cards';

// Spec 8.3, HOME-F-002: Home's cards in the order of `home_layout`, each hideable. The device is a
// stand-in; home-layout.test.ts has the real one.

const device = vi.hoisted(() => {
  const holder: { tell: ((layout: HomeLayout) => void) | null; fail: (error: unknown) => void } = {
    tell: null,
    fail: () => undefined,
  };
  return holder;
});
const watchHomeLayout: DeviceReader<HomeLayout> = (_userId, _key, listener, onError) => {
  device.tell = listener;
  device.fail = onError;
  return () => undefined;
};
vi.mock('./home-layout', () => ({
  get watchHomeLayout() {
    return watchHomeLayout;
  },
}));
vi.mock('../../../lib/sync/sync-provider', () => ({
  useDeviceSync: () => ({ userId: 'user-1', generation: 0 }),
}));
vi.mock('../../../lib/sentry/report', () => ({ reportError: vi.fn() }));

beforeEach(() => {
  device.tell = null;
});
afterEach(cleanup);

const shown = () => screen.queryAllByRole('paragraph').map((card) => card.textContent);

async function showCards() {
  render(
    <HomeCards
      cards={{ attendance: <p>Attendance</p>, focus: <p>Focus</p>, exams: <p>Exams</p> }}
    />,
  );
  await vi.waitFor(() => {
    expect(device.tell).not.toBeNull();
  });
}

function tell(layout: HomeLayout) {
  act(() => device.tell?.(layout));
}

describe('8.3 Home’s cards', () => {
  it('HOME-F-002 are in the student’s own order, without those they hide', async () => {
    await showCards();
    tell({ order: ['exams', 'attendance', 'focus'], hidden: ['attendance'] });
    expect(shown()).toEqual(['Exams', 'Focus']);
    tell({ order: ['exams', 'attendance', 'focus'], hidden: [] });
    expect(shown()).toEqual(['Exams', 'Attendance', 'Focus']);
  });

  it('HOME-F-002 a card that their layout doesn’t name comes last; one that isn’t built yet is left out', async () => {
    await showCards();
    tell({ order: ['board', 'focus'], hidden: [] });
    expect(shown()).toEqual(['Focus', 'Attendance', 'Exams']);
  });

  it('HOME-F-002 are all there until the device has answered, and when it can’t', async () => {
    await showCards();
    expect(shown()).toEqual(['Attendance', 'Focus', 'Exams']);
    tell({ order: ['focus', 'exams'], hidden: ['attendance'] });
    expect(shown()).toEqual(['Focus', 'Exams']);
    act(() => {
      device.fail(new Error('read failed'));
    });
    expect(shown()).toEqual(['Attendance', 'Focus', 'Exams']);
  });
});
