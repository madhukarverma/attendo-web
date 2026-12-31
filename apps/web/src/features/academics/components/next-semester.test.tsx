// @vitest-environment jsdom
import type { IsoDate } from '@attendo/core';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createQueryClient } from '../../../lib/sync/query-client';
import { fakeSupabase, MCA, NITT, pack, SEM1_TERM, SEM2_TERM } from '../../../test/pack-fixtures';
import { loadTerms } from '../../onboarding';

// ACAD-F-002 Home's card for the next semester: from the day it is offered, until "Later" or the
// move. The rules are proved in packages/core, the move itself in integration/, and how Home makes
// room for the card in e2e/journey-semester.spec.ts.

vi.hoisted(() => {
  // The onboarding module's entry also brings its pages, which read the public variables.
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'ci-placeholder-anon-key-not-a-secret');
});
const USER = 'user-1';
vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('next/link', () => import('../../../test/link'));
vi.mock('../../../lib/sync/sync-provider', () => ({
  useDeviceSync: () => ({ userId: USER, generation: 0 }),
}));
const server = vi.hoisted(() => ({
  fetchStudent: vi.fn(),
  fetchCollege: vi.fn(),
  fetchTerms: vi.fn(),
}));
vi.mock('../student-data', () => server);
const device = vi.hoisted(() => {
  const state = {
    later: null as string | null,
    tell: null as ((day: string | null) => void) | null,
  };
  return {
    state,
    watchLater: (_user: string, _key: string, listener: (day: string | null) => void) => {
      state.tell = listener;
      listener(state.later);
      return () => undefined;
    },
    saveLater: vi.fn((_user: string, day: IsoDate) => {
      state.later = day;
      act(() => state.tell?.(day));
      return Promise.resolve();
    }),
  };
});
vi.mock('../semester-move-store', () => device);

const { SemesterMoveCard } = await import('./semester-move-card');

const term = { id: SEM1_TERM, semester: 1, startsOn: '2026-08-13', endsOn: '2026-12-17' };
const student = { displayName: 'Asha Rao', institutionId: NITT, programmeId: MCA, term };
const CARD = { name: /Semester II/u };
const card = () => screen.queryByRole('region', CARD);
const arrived = () => screen.findByRole('region', CARD);

/** Home on this day in India, with the greeting above the card. */
async function home(day: IsoDate) {
  vi.setSystemTime(new Date(`${day}T09:00:00+05:30`));
  const client = createQueryClient();
  render(
    <QueryClientProvider client={client}>
      <main>
        <h1 tabIndex={-1}>Hi, Asha</h1>
        {await SemesterMoveCard()}
      </main>
    </QueryClientProvider>,
  );
  // What the card asks for is in, and there was time to show it.
  await waitFor(() => {
    expect(server.fetchTerms).toHaveBeenCalledWith(USER, MCA);
  });
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  Object.assign(device.state, { later: null, tell: null });
  device.saveLater.mockClear();
  server.fetchStudent.mockReset().mockResolvedValue(student);
  server.fetchCollege.mockReset().mockResolvedValue({
    timezone: 'Asia/Kolkata',
    weekendDays: [6, 7],
    minAttendancePercent: 75,
    courses: [],
  });
  const terms = await loadTerms(fakeSupabase(pack({})), [MCA]);
  server.fetchTerms.mockReset().mockResolvedValue(terms);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('ACAD-F-002 Home offers the next semester', () => {
  it('ACAD-F-002 from the day after the last one, with the way to it', async () => {
    await home('2026-12-17');
    expect(card()).toBeNull();
    cleanup();
    await home('2026-12-18');
    expect((await arrived()).textContent).toMatch(/^Semester II starts on Mon, 4 Jan/u);
    expect(screen.getByRole('link', { name: 'Set up Semester II' }).getAttribute('href')).toBe(
      '/app/settings/academics?move=1',
    );
  });

  it('ACAD-F-002 once it has started, it says so', async () => {
    await home('2027-01-04');
    expect((await arrived()).textContent).toMatch(/^Semester II started on Mon, 4 Jan/u);
  });

  it('ACAD-F-002 "Later" puts it off for three days, and the focus stays on the page', async () => {
    await home('2026-12-31');
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Later' }));
    await waitFor(() => {
      expect(card()).toBeNull();
    });
    expect(device.saveLater).toHaveBeenCalledExactlyOnceWith(USER, '2026-12-31');
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
    cleanup();
    await home('2027-01-02');
    expect(card()).toBeNull();
    cleanup();
    await home('2027-01-03');
    await arrived();
  });

  it('ACAD-F-002 is gone once the student has moved', async () => {
    server.fetchStudent.mockResolvedValue({ ...student, term: { ...term, id: SEM2_TERM } });
    await home('2027-01-04');
    expect(card()).toBeNull();
  });
});
