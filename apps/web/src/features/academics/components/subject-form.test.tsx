// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { subjectRow } from '../../../test/subject-row';
import type { SubjectFormProps } from './subject-form';

// The one subject form (8.4, ONB-F-006): what its fields start with, core's checks shown on the
// fields they are about, and what it gives to save.

vi.hoisted(() => {
  // The onboarding module's entry, whose words name the fields, reads the public variables.
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'ci-placeholder-anon-key-not-a-secret');
});
vi.mock('next-intl/server', () => import('../../../test/intl'));

const { academicsCopy } = await import('./copy-server');
const { SubjectForm } = await import('./subject-form');

const { form: copy } = await academicsCopy();
const os = subjectRow('os', 'Operating Systems', {
  code: 'CA703',
  target_percent: 80,
  lecture_hours: 40,
  credits: 3.5,
  color_index: 1,
});
const maths = subjectRow('maths', 'Mathematics', { code: 'CA700', color_index: 0 });
const old = subjectRow('old', 'Mini Project', {
  code: 'CA799',
  color_index: 2,
  archived_at: '2026-09-15T04:00:00Z',
});

function show(change: Partial<SubjectFormProps> = {}) {
  const props = {
    copy,
    subject: null,
    rows: [maths, os, old],
    minAttendancePercent: 75,
    pending: false,
    onSave: vi.fn(),
    onCancel: vi.fn(),
    ...change,
  };
  render(<SubjectForm {...props} />);
  return props;
}

const field = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name });
const save = () => user.click(screen.getByRole('button', { name: 'Save' }));
/** What a field says below it. */
const note = (name: string) =>
  document.getElementById(field(name).getAttribute('aria-describedby') ?? '')?.textContent;
const user = userEvent.setup();

afterEach(cleanup);

describe('ONB-F-006 a new subject (8.4)', () => {
  it('starts with the college’s target, and gets the colour the term uses least', async () => {
    const { onSave } = show({ minAttendancePercent: 80 });
    expect(field('Target (%)').value).toBe('80');
    expect(note('Target (%)')).toBe("Your college's minimum is 80%.");
    expect(field('Lecture hours (optional)').value).toBe('');
    // Adding one doesn't ask for a colour (8.4).
    expect(screen.queryByRole('group', { name: 'Colour' })).toBeNull();
    await user.type(field('Subject name'), ' Research Methods ');
    await save();
    expect(onSave).toHaveBeenCalledExactlyOnceWith({
      name: 'Research Methods',
      code: null,
      type: 'theory',
      targetPercent: 80,
      lectureHours: null,
      credits: null,
      // Blue and orange are taken; the archived subject's teal is free again.
      colorIndex: 2,
    });
  });

  it('takes the numbers as typed', async () => {
    const { onSave } = show();
    await user.type(field('Subject name'), 'Research Methods');
    await user.type(field('Code (optional)'), 'RM01');
    await user.click(screen.getByRole('radio', { name: 'Other' }));
    await user.clear(field('Target (%)'));
    await user.type(field('Target (%)'), '85');
    await user.type(field('Lecture hours (optional)'), '45');
    await user.type(field('Credits (optional)'), '2.5{Enter}');
    expect(onSave).toHaveBeenCalledExactlyOnceWith({
      name: 'Research Methods',
      code: 'RM01',
      type: 'other',
      targetPercent: 85,
      lectureHours: 45,
      credits: 2.5,
      colorIndex: 2,
    });
  });
});

describe('ONB-F-006 editing a subject (8.4)', () => {
  it('starts with what the subject has, and gives back what changed with the rest', async () => {
    const { onSave } = show({ subject: os });
    expect(field('Subject name').value).toBe('Operating Systems');
    expect(field('Code (optional)').value).toBe('CA703');
    expect(field('Target (%)').value).toBe('80');
    expect(field('Lecture hours (optional)').value).toBe('40');
    expect(field('Credits (optional)').value).toBe('3.5');
    const colours = screen.getByRole('group', { name: 'Colour' });
    expect(colours.querySelectorAll('input')).toHaveLength(8);
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Orange' }).checked).toBe(true);
    await user.click(screen.getByRole('radio', { name: 'Violet' }));
    await user.clear(field('Lecture hours (optional)'));
    // Its own code isn't taken.
    await save();
    expect(onSave).toHaveBeenCalledExactlyOnceWith({
      name: 'Operating Systems',
      code: 'CA703',
      type: 'theory',
      targetPercent: 80,
      lectureHours: null,
      credits: 3.5,
      colorIndex: 6,
    });
  });
});

describe('ONB-F-006 the checks (8.4)', () => {
  it('9.12 each wrong field says why, the first takes the focus, and all are announced', async () => {
    const { onSave } = show();
    await user.type(field('Code (optional)'), 'ca799');
    await user.clear(field('Target (%)'));
    await user.type(field('Lecture hours (optional)'), '400');
    await user.type(field('Credits (optional)'), '3,5');
    await save();
    expect(onSave).not.toHaveBeenCalled();
    const said = {
      'Subject name': 'Give the subject a name.',
      // An archived subject keeps its code.
      'Code (optional)': 'Two subjects have the same code. Change one.',
      'Target (%)': 'The target is a whole number from 1 to 100.',
      'Lecture hours (optional)': 'Lecture hours are a whole number up to 200.',
      'Credits (optional)': 'Credits are a number up to 99.9, with one decimal at most.',
    };
    for (const [name, problem] of Object.entries(said)) {
      expect(note(name)).toBe(problem);
      expect(field(name).getAttribute('aria-invalid')).toBe('true');
    }
    expect(screen.getByRole('alert').textContent).toBe(Object.values(said).join(' '));
    expect(document.activeElement).toBe(field('Subject name'));
  });

  it("an edit can't take another subject's code", async () => {
    const { onSave } = show({ subject: os });
    const code = field('Code (optional)');
    await user.clear(code);
    await user.type(code, 'ca700');
    await save();
    expect(onSave).not.toHaveBeenCalled();
    expect(note('Code (optional)')).toBe('Two subjects have the same code. Change one.');
    expect(document.activeElement).toBe(code);
  });

  it('A11Y-N-001 the problems are said once for each save, not again at every key', async () => {
    show();
    await user.type(field('Credits (optional)'), 'three');
    await save();
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Give the subject a name.');
    // The same save again says the same again.
    await save();
    expect(screen.getByRole('alert')).not.toBe(alert);
    await user.type(field('Subject name'), 'R');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(field('Credits (optional)').getAttribute('aria-invalid')).toBe('true');
  });

  it('a field that changes is no longer called wrong; the next save checks it again', async () => {
    const { onSave } = show({ subject: os });
    await user.clear(field('Target (%)'));
    await user.type(field('Target (%)'), '0');
    await user.clear(field('Credits (optional)'));
    await user.type(field('Credits (optional)'), '.');
    await save();
    expect(document.activeElement).toBe(field('Target (%)'));
    await user.clear(field('Target (%)'));
    await user.type(field('Target (%)'), '60');
    expect(note('Target (%)')).toBe("Your college's minimum is 75%.");
    expect(field('Target (%)').getAttribute('aria-invalid')).toBeNull();
    // The other one still is.
    expect(field('Credits (optional)').getAttribute('aria-invalid')).toBe('true');
    await user.clear(field('Credits (optional)'));
    await save();
    expect(onSave).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ targetPercent: 60, credits: null }),
    );
  });

  it('while a save runs, Enter doesn’t save again', async () => {
    const { onSave } = show({ subject: os, pending: true });
    await user.type(field('Subject name'), '{Enter}');
    expect(onSave).not.toHaveBeenCalled();
  });
});
