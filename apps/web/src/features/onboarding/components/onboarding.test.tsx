// @vitest-environment jsdom
import { fixedClock } from '@attendo/core';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadOnboarding, type OnboardingData } from '../queries';
import { later } from '../../../test/later';
import { fakeSupabase, MCA, NITT, pack, SEM1_TERM, USER } from '../../../test/pack-fixtures';
import { onboardingCopy } from './copy-server';
import { CollegeStep } from './college-step';
import { OnboardingFlow } from './onboarding-flow';
import { SemesterStep } from './semester-step';
import { StepHostContext } from './use-step';

// Spec 8.2: each step's content, empty, loading and error states; Back; focus on the new
// step's heading; the subjects' rules and the ticks kept over a reload (D4).

vi.mock('next-intl/server', () => import('../../../test/intl'));
const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router, redirect: vi.fn() }));
const actions = vi.hoisted(() => ({
  chooseCollegeAction: vi.fn(),
  chooseSemesterAction: vi.fn(),
  finishOnboardingAction: vi.fn(),
}));
vi.mock('../server/actions', () => actions);
const store = vi.hoisted(() => ({ saveSubjects: vi.fn() }));
vi.mock('../subject-store', () => store);
vi.mock('../../../lib/sentry/report', () => ({ reportError: vi.fn() }));

const copy = await onboardingCopy();
const clock = fixedClock();
const empty = { institution_id: null, programme_id: null, current_term_id: null };

async function data(profile: Record<string, unknown>, change: Partial<OnboardingData> = {}) {
  return { ...(await loadOnboarding(fakeSupabase(pack(profile)), USER, clock)), ...change };
}

function heading() {
  return screen.getByRole('heading', { level: 1 });
}

beforeEach(() => {
  window.sessionStorage.clear();
  for (const action of Object.values(actions)) action.mockReset();
  store.saveSubjects.mockReset();
  router.refresh.mockReset();
});
afterEach(cleanup);

describe('ONB-F-001 step 1, your college', () => {
  it('ONB-F-001 shows step 1 of 4 with the only college picked, and saves it', async () => {
    actions.chooseCollegeAction.mockResolvedValue({ ok: true });
    render(<OnboardingFlow data={await data(empty)} copy={copy} />);
    expect(heading().textContent).toBe('Your college');
    expect(screen.getByRole('img', { name: 'Step 1 of 4' })).toBeTruthy();
    const college = screen.getByRole<HTMLInputElement>('radio', { name: 'NIT Tiruchirappalli' });
    expect(college.checked).toBe(true);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Continue' }));
    // The step loads its schema before it calls the server, so the call comes a moment later.
    await vi.waitFor(() => {
      expect(router.refresh).toHaveBeenCalled();
    });
    expect(actions.chooseCollegeAction).toHaveBeenCalledWith({ institutionId: NITT });
  });

  it('8.2 with no college open, it says so and offers nothing to continue', async () => {
    render(<OnboardingFlow data={await data(empty, { institutions: [] })} copy={copy} />);
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('No colleges yet');
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
  });

  it('8.2 while saving the button is busy, and a failure shows its code', async () => {
    const pending = later<{ ok: false; code: 'SYS-500' }>();
    actions.chooseCollegeAction.mockReturnValue(pending.promise);
    render(<OnboardingFlow data={await data(empty)} copy={copy} />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByRole('button', { name: 'Continue' }).getAttribute('aria-busy')).toBe('true');
    await vi.waitFor(() => {
      expect(actions.chooseCollegeAction).toHaveBeenCalled();
    });
    await act(async () => {
      pending.settle({ ok: false, code: 'SYS-500' });
      await pending.promise;
    });
    expect((await screen.findByRole('alert')).textContent).toContain('(SYS-500)');
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it('8.2 the step stays busy while the page reloads for the next step', () => {
    const refresh = vi.fn();
    render(
      <StepHostContext value={{ refreshing: true, refresh }}>
        <CollegeStep
          copy={copy}
          institutions={[{ id: NITT, name: 'NIT Tiruchirappalli' }]}
          initial={NITT}
          onSaved={vi.fn()}
        />
      </StepHostContext>,
    );
    expect(screen.getByRole('button', { name: 'Continue' }).getAttribute('aria-busy')).toBe('true');
  });

  it('SYS-900 a choice the pack no longer has reloads the lists', async () => {
    actions.chooseCollegeAction.mockResolvedValue({ ok: false, code: 'SYS-900' });
    render(<OnboardingFlow data={await data(empty)} copy={copy} />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Continue' }));
    expect((await screen.findByRole('alert')).textContent).toContain('(SYS-900)');
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });

  it('SYS-900 a throw that is not a redirect shows SYS-900 and never reloads the page', async () => {
    actions.chooseCollegeAction.mockRejectedValue(new Error('network'));
    render(<OnboardingFlow data={await data(empty)} copy={copy} />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Continue' }));
    expect((await screen.findByRole('alert')).textContent).toContain('(SYS-900)');
    // Offline, a reload would leave for the browser's own error page (9.12).
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it('SEC-S-007 the browser checks the choice before calling the server', async () => {
    const refresh = vi.fn();
    render(
      <StepHostContext value={{ refreshing: false, refresh }}>
        <CollegeStep
          copy={copy}
          institutions={[{ id: 'nitt', name: 'NIT Tiruchirappalli' }]}
          initial="nitt"
          onSaved={vi.fn()}
        />
      </StepHostContext>,
    );
    await userEvent.setup().click(screen.getByRole('button', { name: 'Continue' }));
    expect((await screen.findByRole('alert')).textContent).toContain('(SYS-900)');
    expect(actions.chooseCollegeAction).not.toHaveBeenCalled();
  });

  it('8.2 a college withdrawn since it was picked counts as no pick', () => {
    const other = '0194f3a2-7c1e-7d3b-9a4f-0000000000ee';
    render(
      <CollegeStep
        copy={copy}
        institutions={[
          { id: NITT, name: 'NIT Tiruchirappalli' },
          { id: other, name: 'Another college' },
        ]}
        initial="0194f3a2-7c1e-7d3b-9a4f-0000000000dd"
        onSaved={vi.fn()}
      />,
    );
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Continue' }).disabled).toBe(true);
  });
});

describe('ONB-F-002 step 2, your programme and semester', () => {
  const afterCollege = { ...empty, institution_id: NITT };

  it('ONB-F-002 names the programme, lists semesters with their terms, and saves the pick', async () => {
    actions.chooseSemesterAction.mockResolvedValue({ ok: true });
    render(<OnboardingFlow data={await data(afterCollege)} copy={copy} />);
    expect(heading().textContent).toBe('Your programme and semester');
    expect(screen.getByText('Programme: Master of Computer Applications')).toBeTruthy();
    const continueButton = screen.getByRole<HTMLButtonElement>('button', { name: 'Continue' });
    expect(continueButton.disabled).toBe(true);
    const user = userEvent.setup();
    await user.click(screen.getByRole('radio', { name: /^Semester I(?!I).*July 2026 session/u }));
    await user.click(continueButton);
    await vi.waitFor(() => {
      expect(actions.chooseSemesterAction).toHaveBeenCalledWith({
        institutionId: NITT,
        programmeId: MCA,
        termId: SEM1_TERM,
      });
    });
  });

  it('8.2 a withdrawn programme falls back to the only one left, with no semester picked', async () => {
    const shown = await data(afterCollege);
    const withdrawn = '0194f3a2-7c1e-7d3b-9a4f-0000000000dd';
    render(
      <SemesterStep
        copy={copy}
        institutionId={NITT}
        programmes={shown.programmes}
        semesters={shown.semesters}
        initialProgramme={withdrawn}
        initialSemester={1}
        onBack={vi.fn()}
        onSaved={vi.fn()}
      />,
    );
    expect(screen.getByText('Programme: Master of Computer Applications')).toBeTruthy();
    expect(
      screen.getAllByRole<HTMLInputElement>('radio').filter((radio) => radio.checked),
    ).toHaveLength(0);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Continue' }).disabled).toBe(true);
  });

  it('8.2 Back shows step 1 and moves focus to its heading', async () => {
    render(<OnboardingFlow data={await data(afterCollege)} copy={copy} />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Back' }));
    expect(heading().textContent).toBe('Your college');
    expect(document.activeElement).toBe(heading());
  });

  it('8.2 with no published semester, it says so', async () => {
    render(
      <OnboardingFlow data={await data(afterCollege, { semesters: { [MCA]: [] } })} copy={copy} />,
    );
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Nothing to pick yet');
  });
});

describe('ONB-F-003 step 3, your subjects', () => {
  const chosen = { institution_id: NITT, programme_id: MCA, current_term_id: SEM1_TERM };

  /** The step is a chunk of its own, so the first time it comes a moment after the rest. */
  async function showSubjects(shown?: OnboardingData) {
    const view = render(<OnboardingFlow data={shown ?? (await data(chosen))} copy={copy} />);
    await screen.findByRole('heading', { name: 'Your subjects' });
    return view;
  }

  it('ONB-F-003 ticks every course but project work, and asks for each elective', async () => {
    await showSubjects();
    const ticked = (name: RegExp) =>
      screen.getByRole<HTMLInputElement>('checkbox', { name }).checked;
    expect(ticked(/^CA701 /u)).toBe(true);
    expect(ticked(/CA705 Data Structures Lab/u)).toBe(true);
    expect(ticked(/CA799 Mini Project/u)).toBe(false);
    expect(screen.queryByRole('checkbox', { name: /CA801/u })).toBeNull();
    const elective = screen.getByRole('group', { name: 'Elective-I: choose one' });
    const options = within(elective).getAllByRole<HTMLInputElement>('radio');
    expect(options.map((option) => option.checked)).toEqual([false, false, false]);
    expect(within(elective).getByRole('radio', { name: 'Not decided yet' })).toBeTruthy();
  });

  it('ONB-F-003 saves the ticked courses, the elective and an added subject', async () => {
    store.saveSubjects.mockResolvedValue({ ok: true });
    await showSubjects();
    const user = userEvent.setup();
    await user.click(screen.getByRole('radio', { name: /CA752 Cloud Computing/u }));
    await user.click(screen.getByRole('button', { name: 'Add another subject' }));
    await user.type(screen.getByLabelText('Subject name'), 'Soft Skills');
    await user.click(screen.getByRole('radio', { name: 'Other' }));
    await user.click(screen.getByRole('button', { name: 'Add subject' }));
    expect(screen.getByRole('button', { name: 'Remove Soft Skills' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(store.saveSubjects).toHaveBeenCalledTimes(1);
    const [userId, termId, drafts] = store.saveSubjects.mock.calls[0] as [
      string,
      string,
      { name: string; type: string; targetPercent: number }[],
    ];
    expect([userId, termId]).toEqual([USER, SEM1_TERM]);
    expect(drafts.map((draft) => draft.name)).toEqual(
      expect.arrayContaining([
        'Data Structures',
        'Data Structures Lab',
        'Cloud Computing',
        'Soft Skills',
      ]),
    );
    expect(drafts.find((draft) => draft.name === 'Cloud Computing')?.type).toBe('theory');
    expect(drafts.every((draft) => draft.targetPercent === 75)).toBe(true);
    expect(router.refresh).toHaveBeenCalled();
    expect(window.sessionStorage.length).toBe(0);
  });

  it('8.2 focus stays in the form when an added subject comes and goes', async () => {
    await showSubjects();
    const user = userEvent.setup();
    for (const name of ['Soft Skills', 'Yoga']) {
      await user.click(screen.getByRole('button', { name: 'Add another subject' }));
      await user.type(screen.getByLabelText('Subject name'), name);
      await user.click(screen.getByRole('button', { name: 'Add subject' }));
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Add another subject' }),
      );
    }
    await user.click(screen.getByRole('button', { name: 'Remove Soft Skills' }));
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { name: 'Subjects you added' }),
    );
    await user.click(screen.getByRole('button', { name: 'Remove Yoga' }));
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Add another subject' }),
    );
  });

  it('8.2 an added subject needs a name, and at least one subject is needed', async () => {
    await showSubjects();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Add another subject' }));
    const name = screen.getByRole<HTMLInputElement>('textbox', { name: 'Subject name' });
    expect(document.activeElement).toBe(name);
    await user.click(screen.getByRole('button', { name: 'Add subject' }));
    const problem = screen.getByText('Give the subject a name.');
    // The problem is read with the field, and focus goes back to it.
    expect(name.getAttribute('aria-describedby')).toBe(problem.closest('ul')?.id);
    expect(document.activeElement).toBe(name);
    // A paste can bring a character that no one sees, and that is no name.
    await user.paste('\u0000 ');
    expect(name.value).toBe('\u0000 ');
    await user.click(screen.getByRole('button', { name: 'Add subject' }));
    expect(screen.getByText('Give the subject a name.')).toBeTruthy();
    for (const box of screen.getAllByRole<HTMLInputElement>('checkbox')) {
      if (box.checked) await user.click(box);
    }
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByRole('alert').textContent).toContain('Pick at least one subject.');
    expect(store.saveSubjects).not.toHaveBeenCalled();
  });

  it('SYNC-201 a push that fails offline says so with its code', async () => {
    store.saveSubjects.mockResolvedValue({ ok: false, code: 'SYNC-201' });
    await showSubjects();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Continue' }));
    expect((await screen.findByRole('alert')).textContent).toContain('(SYNC-201)');
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it('ONB-F-005 ticks changed before a reload come back', async () => {
    const first = await showSubjects();
    await userEvent.setup().click(screen.getByRole('checkbox', { name: /CA705/u }));
    first.unmount();
    await showSubjects();
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: /CA705/u }).checked).toBe(false);
  });

  it('ONB-F-005 a course withdrawn since the reload is dropped, so the step still saves', async () => {
    const withdrawn = '0194f3a2-7c1e-7d3b-9a4f-0000000000ff';
    const shown = await data(chosen);
    const termId = shown.subjects?.termId ?? '';
    window.sessionStorage.setItem(
      `attendo-onboarding-subjects:${termId}`,
      JSON.stringify({
        courseIds: [withdrawn, 7],
        electives: { [withdrawn]: withdrawn, [`${withdrawn}-slot`]: null },
        custom: [{ key: 'k', name: 'Yoga', code: '', type: 'sport' }],
      }),
    );
    store.saveSubjects.mockResolvedValue({ ok: true });
    await showSubjects(shown);
    const ticked = screen.getAllByRole<HTMLInputElement>('checkbox').filter((box) => box.checked);
    expect(ticked).toHaveLength(0);
    expect(screen.queryByText('Yoga')).toBeNull();
    await userEvent.setup().click(screen.getByRole('checkbox', { name: /CA701/u }));
    await userEvent.setup().click(screen.getByRole('button', { name: 'Continue' }));
    await vi.waitFor(() => {
      expect(store.saveSubjects).toHaveBeenCalledTimes(1);
    });
    const drafts = store.saveSubjects.mock.calls[0]?.[2] as { courseId: string | null }[];
    expect(drafts.map((draft) => draft.courseId)).not.toContain(withdrawn);
  });
});

describe('ONB-F-004 step 4, your class group', () => {
  const done = { institution_id: NITT, programme_id: MCA, current_term_id: SEM1_TERM };
  const live = { user_id: USER, term_id: SEM1_TERM, deleted_at: null, archived_at: null };

  async function stepFour() {
    return { ...(await loadOnboarding(fakeSupabase(pack(done, [live])), USER, clock)) };
  }

  it('ONB-F-004 says groups come later, and Finish completes onboarding', async () => {
    actions.finishOnboardingAction.mockResolvedValue({ ok: true });
    render(<OnboardingFlow data={await stepFour()} copy={copy} />);
    expect(heading().textContent).toBe('Your class group');
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Finish' }));
    expect(actions.finishOnboardingAction).toHaveBeenCalled();
  });

  it('8.2 a failed finish shows its code', async () => {
    actions.finishOnboardingAction.mockResolvedValue({ ok: false, code: 'SYS-900' });
    render(<OnboardingFlow data={await stepFour()} copy={copy} />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Finish' }));
    expect((await screen.findByRole('alert')).textContent).toContain('(SYS-900)');
  });
});
