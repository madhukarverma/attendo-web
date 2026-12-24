// @vitest-environment jsdom
import { fixedClock } from '@attendo/core';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fakeSupabase,
  HIDDEN,
  MCA,
  NITT,
  pack,
  SEM1_TERM,
  SEM2_TERM,
  USER,
} from '../../../test/pack-fixtures';
import type { SubjectRow } from '../subject-store';

// ONB-F-006 Settings › Academics: the saved college, programme and semester, changed with the
// onboarding steps; a term with no subjects offers step 3's choices; the term's subjects added,
// edited, archived and restored on the device; the loading, empty and error states (9.12) and
// where focus goes.

vi.hoisted(() => {
  // The onboarding module's entry also brings its pages, which read the public variables.
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'ci-placeholder-anon-key-not-a-secret');
});
vi.mock('next-intl/server', () => import('../../../test/intl'));
const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router, redirect: vi.fn() }));
const actions = vi.hoisted(() => ({
  changeCollegeAction: vi.fn(),
  changeSemesterAction: vi.fn(),
}));
vi.mock('../../onboarding', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../onboarding')>()),
  ...actions,
}));
vi.mock('../../../lib/sync/sync-provider', () => ({
  useDeviceSync: () => ({ userId: USER, generation: 0 }),
}));
const store = vi.hoisted(() => {
  const watching: {
    listener: ((rows: SubjectRow[]) => void) | null;
    onError: ((error: unknown) => void) | null;
  } = { listener: null, onError: null };
  return {
    watching,
    stop: vi.fn(),
    watchSubjects: vi.fn(),
    addSubjects: vi.fn(),
    addSubject: vi.fn(),
    editSubject: vi.fn(),
    setArchived: vi.fn(),
  };
});
vi.mock('../subject-store', () => store);
const student = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock('../hooks/use-student', () => ({ useRefreshStudent: () => student.refresh }));
const sentry = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('../../../lib/sentry/report', () => sentry);

const { loadAcademics } = await import('../queries');
const { academicsCopy } = await import('./copy-server');
const { onboardingCopy } = await import('../../onboarding');
const { AcademicsSettings } = await import('./academics-settings');

const copy = await academicsCopy();
const steps = await onboardingCopy();
const clock = fixedClock();
const chosen = { institution_id: NITT, programme_id: MCA, current_term_id: SEM1_TERM };
const onServer = { user_id: USER, term_id: SEM1_TERM, deleted_at: null, archived_at: null };

async function data(profile: Record<string, unknown>, subjects: Record<string, unknown>[] = []) {
  return loadAcademics(fakeSupabase(pack(profile, subjects)), USER, clock);
}

function row(name: string, change: Partial<SubjectRow> = {}): SubjectRow {
  return {
    id: `0194f3a2-7c1e-7d3b-9a4f-${name
      .padStart(12, '0')
      .slice(-12)
      .replace(/[^0-9a-f]/g, 'a')}`,
    user_id: USER,
    term_id: SEM1_TERM,
    course_id: null,
    name,
    code: null,
    type: 'theory',
    target_percent: 75,
    lecture_hours: null,
    credits: null,
    color_index: 0,
    archived_at: null,
    deleted_at: null,
    client_updated_at: '2026-09-15T03:30:00.000Z',
    ...change,
  };
}

/** The device database answers the watch with these rows. */
async function deviceHas(rows: SubjectRow[]) {
  await vi.waitFor(() => {
    expect(store.watching.listener).not.toBeNull();
  });
  act(() => {
    store.watching.listener?.(rows);
  });
}

const user = () => userEvent.setup();

beforeEach(() => {
  for (const mock of [
    ...Object.values(actions),
    store.addSubjects,
    store.addSubject,
    store.editSubject,
    store.setArchived,
    router.refresh,
    student.refresh,
    sentry.reportError,
  ]) {
    mock.mockReset();
  }
  store.watching.listener = null;
  store.watching.onError = null;
  store.watchSubjects.mockImplementation(
    (
      _user: string,
      _term: string,
      listener: (rows: SubjectRow[]) => void,
      onError: (error: unknown) => void,
    ) => {
      store.watching.listener = listener;
      store.watching.onError = onError;
      return store.stop;
    },
  );
  window.sessionStorage.clear();
});
afterEach(cleanup);

describe('ONB-F-006 the saved college, programme and semester', () => {
  it('shows them, with a way to change the programme or semester', async () => {
    render(<AcademicsSettings data={await data(chosen, [onServer])} copy={copy} steps={steps} />);
    const card = screen.getByRole('region', { name: 'College and semester' });
    expect(within(card).getByText('NIT Tiruchirappalli')).toBeTruthy();
    expect(within(card).getByText('Master of Computer Applications')).toBeTruthy();
    expect(within(card).getByText('Semester I')).toBeTruthy();
    expect(within(card).getByText('July 2026 session')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Change programme or semester' })).toBeTruthy();
    // One college to pick from: nothing to change it to.
    expect(screen.queryByRole('button', { name: 'Change college' })).toBeNull();
    await vi.waitFor(() => {
      expect(store.watchSubjects).toHaveBeenCalledWith(
        USER,
        SEM1_TERM,
        expect.any(Function),
        expect.any(Function),
      );
    });
  });

  it('changes the semester with the onboarding step, saving all three together', async () => {
    actions.changeSemesterAction.mockResolvedValue({ ok: true });
    render(<AcademicsSettings data={await data(chosen, [onServer])} copy={copy} steps={steps} />);
    await user().click(screen.getByRole('button', { name: 'Change programme or semester' }));
    const heading = screen.getByRole('heading', { name: 'Your programme and semester' });
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(heading);
    });
    expect(screen.getByRole<HTMLInputElement>('radio', { name: /^Semester I(?!I)/u }).checked).toBe(
      true,
    );
    await user().click(screen.getByRole('radio', { name: /^Semester II/u }));
    await user().click(screen.getByRole('button', { name: 'Save' }));
    await vi.waitFor(() => {
      expect(actions.changeSemesterAction).toHaveBeenCalledWith({
        institutionId: NITT,
        programmeId: MCA,
        termId: SEM2_TERM,
      });
    });
    await vi.waitFor(() => {
      expect(router.refresh).toHaveBeenCalled();
    });
    // The other tabs take the semester from the shared data (Stage 2 clarification t).
    expect(student.refresh).toHaveBeenCalledTimes(1);
  });

  it('Cancel leaves everything as it was and returns focus to Change', async () => {
    render(<AcademicsSettings data={await data(chosen, [onServer])} copy={copy} steps={steps} />);
    await user().click(screen.getByRole('button', { name: 'Change programme or semester' }));
    await user().click(screen.getByRole('button', { name: 'Cancel' }));
    const change = screen.getByRole('button', { name: 'Change programme or semester' });
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(change);
    });
    expect(actions.changeSemesterAction).not.toHaveBeenCalled();
    expect(student.refresh).not.toHaveBeenCalled();
  });

  it('a refused change says so (SYS-900) and reloads the lists', async () => {
    actions.changeSemesterAction.mockResolvedValue({ ok: false, code: 'SYS-900' });
    render(<AcademicsSettings data={await data(chosen, [onServer])} copy={copy} steps={steps} />);
    await user().click(screen.getByRole('button', { name: 'Change programme or semester' }));
    await user().click(screen.getByRole('button', { name: 'Save' }));
    await vi.waitFor(() => {
      expect(screen.getByText(/Something unexpected happened/)).toBeTruthy();
    });
    expect(router.refresh).toHaveBeenCalled();
  });

  it('with no programme or term saved, the semester step is all it shows, with no Cancel', async () => {
    render(
      <AcademicsSettings
        data={await data({ ...chosen, programme_id: null, current_term_id: null })}
        copy={copy}
        steps={steps}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Your programme and semester' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'College and semester' })).toBeNull();
    expect(store.watchSubjects).not.toHaveBeenCalled();
  });

  it('with no college saved, the college step comes first', async () => {
    actions.changeCollegeAction.mockResolvedValue({ ok: true });
    const none = { institution_id: null, programme_id: null, current_term_id: null };
    render(<AcademicsSettings data={await data(none)} copy={copy} steps={steps} />);
    expect(screen.getByRole('heading', { name: 'Your college' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
    await user().click(screen.getByRole('button', { name: 'Save' }));
    await vi.waitFor(() => {
      expect(actions.changeCollegeAction).toHaveBeenCalledWith({ institutionId: NITT });
    });
  });
});

describe('ONB-F-006 changing the college, when there is more than one', () => {
  async function twoColleges() {
    const tables = pack(chosen, [onServer]);
    tables.institutions = (tables.institutions ?? []).map((institution) =>
      institution.id === HIDDEN ? { ...institution, status: 'active' } : institution,
    );
    return loadAcademics(fakeSupabase(tables), USER, clock);
  }

  it('saves only a different college; the same one changes nothing', async () => {
    actions.changeCollegeAction.mockResolvedValue({ ok: true });
    render(<AcademicsSettings data={await twoColleges()} copy={copy} steps={steps} />);
    await user().click(screen.getByRole('button', { name: 'Change college' }));
    expect(screen.getByRole('heading', { name: 'Your college' })).toBeTruthy();
    await user().click(screen.getByRole('button', { name: 'Save' }));
    await vi.waitFor(() => {
      expect(router.refresh).toHaveBeenCalled();
    });
    expect(actions.changeCollegeAction).not.toHaveBeenCalled();
    cleanup();

    render(<AcademicsSettings data={await twoColleges()} copy={copy} steps={steps} />);
    await user().click(screen.getByRole('button', { name: 'Change college' }));
    await user().click(screen.getByRole('radio', { name: 'A college not open yet' }));
    await user().click(screen.getByRole('button', { name: 'Save' }));
    await vi.waitFor(() => {
      expect(actions.changeCollegeAction).toHaveBeenCalledWith({ institutionId: HIDDEN });
    });
  });

  it('after a different college, focus moves to the semester step it now needs', async () => {
    actions.changeCollegeAction.mockResolvedValue({ ok: true });
    const before = await twoColleges();
    const { rerender } = render(<AcademicsSettings data={before} copy={copy} steps={steps} />);
    await user().click(screen.getByRole('button', { name: 'Change college' }));
    await user().click(screen.getByRole('radio', { name: 'A college not open yet' }));
    await user().click(screen.getByRole('button', { name: 'Save' }));
    await vi.waitFor(() => {
      expect(router.refresh).toHaveBeenCalled();
    });
    // The refreshed page: the new college, with no programme or term saved.
    const after = { ...before, institution: { id: HIDDEN, name: 'Other' }, term: null };
    rerender(<AcademicsSettings data={after} copy={copy} steps={steps} />);
    const heading = screen.getByRole('heading', { name: 'Your programme and semester' });
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(heading);
    });
  });

  it('Cancel returns focus to Change college', async () => {
    render(<AcademicsSettings data={await twoColleges()} copy={copy} steps={steps} />);
    await user().click(screen.getByRole('button', { name: 'Change college' }));
    await user().click(screen.getByRole('button', { name: 'Cancel' }));
    const change = screen.getByRole('button', { name: 'Change college' });
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(change);
    });
  });

  it('without a term, the semester step offers Change college', async () => {
    const tables = pack({ ...chosen, programme_id: null, current_term_id: null });
    tables.institutions = (tables.institutions ?? []).map((institution) => ({
      ...institution,
      status: 'active',
    }));
    render(
      <AcademicsSettings
        data={await loadAcademics(fakeSupabase(tables), USER, clock)}
        copy={copy}
        steps={steps}
      />,
    );
    await user().click(screen.getByRole('button', { name: 'Change college' }));
    expect(screen.getByRole('heading', { name: 'Your college' })).toBeTruthy();
    await user().click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('heading', { name: 'Your programme and semester' })).toBeTruthy();
  });
});

describe("ONB-F-006 the term's subjects", () => {
  it('9.12 shows loading until the device answers, and while a pull is still to bring them', async () => {
    render(<AcademicsSettings data={await data(chosen, [onServer])} copy={copy} steps={steps} />);
    expect(screen.getByTestId('subjects-skeleton')).toBeTruthy();
    // The server has one; the device none yet.
    await deviceHas([]);
    expect(screen.getByTestId('subjects-skeleton')).toBeTruthy();
    await deviceHas([row('Data Structures')]);
    expect(screen.queryByTestId('subjects-skeleton')).toBeNull();
    expect(screen.getByText('Data Structures')).toBeTruthy();
  });

  it('a term with no subjects offers the onboarding choices, saved on the device', async () => {
    render(<AcademicsSettings data={await data(chosen)} copy={copy} steps={steps} />);
    await deviceHas([]);
    expect(screen.getByRole('heading', { name: 'Your subjects' })).toBeTruthy();
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: /CA701/ }).checked).toBe(true);
    await user().click(screen.getByRole('button', { name: 'Save subjects' }));
    await vi.waitFor(() => {
      expect(store.addSubjects).toHaveBeenCalled();
    });
    const [userId, drafts] = store.addSubjects.mock.calls[0] as [string, { code: string }[]];
    expect(userId).toBe(USER);
    expect(drafts.map((draft) => draft.code)).toEqual(['CA701', 'CA705']);
    await deviceHas([row('Data Structures'), row('Data Structures Lab')]);
    const heading = screen.getByRole('heading', { name: 'Subjects' });
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(heading);
    });
  });

  it('a failed read says so (SYS-900), is reported, and "Try again" reads again', async () => {
    render(<AcademicsSettings data={await data(chosen)} copy={copy} steps={steps} />);
    await vi.waitFor(() => {
      expect(store.watching.onError).not.toBeNull();
    });
    act(() => {
      store.watching.onError?.(new Error('read failed'));
    });
    expect(screen.getByText(/Something unexpected happened/)).toBeTruthy();
    await vi.waitFor(() => {
      expect(sentry.reportError).toHaveBeenCalledWith(expect.any(Error), 'SYS-900');
    });
    store.watching.listener = null;
    await user().click(screen.getByRole('button', { name: 'Try again' }));
    // The button is gone: the focus waits at the heading for what comes.
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Subjects' }));
    await deviceHas([row('Data Structures')]);
    expect(screen.getByText('Data Structures')).toBeTruthy();
  });

  it('stops watching when the page goes', async () => {
    const view = render(
      <AcademicsSettings data={await data(chosen, [onServer])} copy={copy} steps={steps} />,
    );
    await deviceHas([row('Data Structures')]);
    view.unmount();
    expect(store.stop).toHaveBeenCalled();
  });
});
