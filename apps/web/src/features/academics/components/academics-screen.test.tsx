// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { pagesOnTheirWay } from '../../../test/link';
import { MCA, NITT, SEM1_TERM, USER } from '../../../test/pack-fixtures';
import type { AcademicsData } from '../queries';

// /app/settings/academics on the server (ONB-F-006): reads what is saved as the student, hands
// it to the section with its words; a failed read is SYS-500 with a way to try again (9.12); a
// session that ended goes to sign-in and back.

vi.hoisted(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'ci-placeholder-anon-key-not-a-secret');
});
vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('next/link', () => import('../../../test/link'));
const nav = vi.hoisted(() => ({
  redirect: vi.fn(() => {
    throw new Error('redirected');
  }),
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock('next/navigation', () => nav);
const session = vi.hoisted(() => {
  const state: { userId: string | undefined; fail: string | undefined } = {
    userId: '0194f3a2-7c1e-7d3b-9a4f-0000000000aa',
    fail: undefined,
  };
  return state;
});
vi.mock('../../../lib/supabase/server', async () => {
  const fixtures = await import('../../../test/pack-fixtures');
  const chosen = {
    institution_id: fixtures.NITT,
    programme_id: fixtures.MCA,
    current_term_id: fixtures.SEM1_TERM,
  };
  return {
    createSupabaseServerClient: () =>
      Promise.resolve(
        Object.assign(fixtures.fakeSupabase(fixtures.pack(chosen), session.fail), {
          auth: {
            getClaims: () =>
              Promise.resolve({
                data: session.userId === undefined ? null : { claims: { sub: session.userId } },
              }),
          },
        }),
      ),
  };
});
const sentry = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('../../../lib/sentry/report', () => sentry);
vi.mock('./academics-settings', () => ({
  AcademicsSettings: ({ data }: { data: AcademicsData }) => <p>settings for {data.term?.name}</p>,
}));

const { AcademicsScreen, AcademicsView } = await import('./academics-screen');

afterEach(() => {
  cleanup();
  session.fail = undefined;
  session.userId = USER;
});

describe('ONB-F-006 the Academics page on the server', () => {
  it("reads the student's saved choices and shows the section with them", async () => {
    const tree = (await AcademicsScreen()) as ReactElement<{ data: AcademicsData }>;
    expect(tree.type).toBe(AcademicsView);
    expect(tree.props.data).toMatchObject({
      userId: USER,
      institution: { id: NITT },
      programmeId: MCA,
      term: { id: SEM1_TERM, semester: 1 },
    });
    render(await AcademicsView(tree.props));
    expect(screen.getByText('settings for July 2026 session')).toBeTruthy();
  });

  it('9.12 a failed read is SYS-500, reported, with a way to try again', async () => {
    session.fail = 'profiles';
    pagesOnTheirWay();
    render(await AcademicsScreen());
    expect(screen.getByText(/Something went wrong on our side/)).toBeTruthy();
    const again = screen.getByRole('link', { name: 'Try again' });
    expect(again.getAttribute('href')).toBe('/app/settings/academics');
    // PERF-N-004.
    expect(again.querySelector('.ui-spinner')).not.toBeNull();
    expect(sentry.reportError).toHaveBeenCalledWith(expect.any(Error), 'SYS-500');
  });

  it('a session that ended goes to sign-in, then back here', async () => {
    session.userId = undefined;
    await expect(AcademicsScreen()).rejects.toThrow('redirected');
    expect(nav.redirect).toHaveBeenCalledWith('/sign-in?next=%2Fapp%2Fsettings%2Facademics');
  });
});
