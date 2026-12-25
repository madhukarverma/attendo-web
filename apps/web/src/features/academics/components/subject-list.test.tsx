// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { later } from '../../../test/later';
import { subjectRow } from '../../../test/subject-row';
import type { SubjectRow } from '../subject-store';
import type { SubjectListProps } from './subject-list';

// ONB-F-006: the term's subjects in Settings › Academics. Each change is written on the device
// (the store); focus follows the subject a change moved; what changed is announced; a failed write
// says SYS-900. The form itself is proved in subject-form.test.tsx.

vi.hoisted(() => {
  // The onboarding module's entry also brings its pages, which read the public variables.
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'ci-placeholder-anon-key-not-a-secret');
});
vi.mock('next-intl/server', () => import('../../../test/intl'));
const store = vi.hoisted(() => ({
  addSubject: vi.fn(),
  editSubject: vi.fn(),
  setArchived: vi.fn(),
}));
vi.mock('../subject-store', () => store);
const sentry = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('../../../lib/sentry/report', () => sentry);

const { academicsCopy } = await import('./copy-server');
const { SubjectList } = await import('./subject-list');

const copy = await academicsCopy();
const USER = 'user-1';
const TERM = 'sem-1';

const ds = subjectRow('ds', 'Data Structures', { code: 'CA701' });
const lab = subjectRow('lab', 'Data Structures Lab', {
  code: 'CA705',
  type: 'lab',
  color_index: 6,
});
const old = subjectRow('old', 'Mini Project', {
  code: 'CA799',
  type: 'other',
  archived_at: '2026-09-15T04:00:00Z',
});

function props(rows: SubjectRow[]): SubjectListProps {
  return {
    copy,
    semesterName: 'Semester I',
    userId: USER,
    termId: TERM,
    minAttendancePercent: 75,
    rows,
  };
}

function status() {
  return screen.getByRole('status').textContent;
}

const user = () => userEvent.setup();

beforeEach(() => {
  for (const mock of [...Object.values(store), sentry.reportError]) mock.mockReset();
});
afterEach(cleanup);

describe('ONB-F-006 the list', () => {
  it('shows each subject with its colour, code and type, and the archived ones apart', () => {
    render(<SubjectList {...props([ds, lab, old])} />);
    expect(screen.getByText(/Your subjects for Semester I\./)).toBeTruthy();
    const lists = screen.getAllByRole('list');
    const current = lists[0];
    if (current === undefined) throw new Error('no list');
    const items = within(current).getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual([
      expect.stringContaining('CA701 Data Structures Theory'),
      expect.stringContaining('CA705 Data Structures Lab Lab'),
    ]);
    expect(items.map((item) => item.querySelector('[style]')?.getAttribute('style'))).toEqual([
      'background: var(--subject-0);',
      'background: var(--subject-6);',
    ]);
    expect(screen.getByRole('button', { name: 'Edit Data Structures' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Archive Data Structures Lab' })).toBeTruthy();
    const archived = screen.getByRole('region', { name: 'Archived' });
    expect(within(archived).getByText(/Mini Project/)).toBeTruthy();
    expect(within(archived).getByRole('button', { name: 'Restore Mini Project' })).toBeTruthy();
  });

  it('9.12 says so when every subject is archived', () => {
    render(<SubjectList {...props([old])} />);
    expect(
      screen.getByText('No subjects this semester. Add one, or restore one below.'),
    ).toBeTruthy();
    cleanup();
    render(<SubjectList {...props([])} />);
    expect(screen.getByText('No subjects this semester yet. Add one.')).toBeTruthy();
  });
});

describe('ONB-F-006 adding a subject', () => {
  it('takes the name first, then saves the subject on the device', async () => {
    const added = subjectRow('rm', 'Research Methods', { code: 'RM01', type: 'lab' });
    store.addSubject.mockResolvedValue(added);
    const view = render(<SubjectList {...props([ds])} />);
    await user().click(screen.getByRole('button', { name: 'Add a subject' }));
    const form = screen.getByRole('form', { name: 'New subject' });
    const name = within(form).getByRole('textbox', { name: 'Subject name' });
    expect(document.activeElement).toBe(name);
    await user().type(name, 'Research Methods');
    await user().type(within(form).getByRole('textbox', { name: 'Code (optional)' }), 'RM01');
    await user().click(within(form).getByRole('radio', { name: 'Lab' }));
    await user().click(within(form).getByRole('button', { name: 'Save' }));
    await vi.waitFor(() => {
      expect(status()).toBe('Research Methods added.');
    });
    expect(store.addSubject).toHaveBeenCalledWith(USER, TERM, {
      name: 'Research Methods',
      code: 'RM01',
      type: 'lab',
      targetPercent: 75,
      lectureHours: null,
      credits: null,
      colorIndex: 1,
    });
    // The new row arrives from the device database; focus waits for its Edit button.
    view.rerender(<SubjectList {...props([ds, added])} />);
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Edit Research Methods' }),
      );
    });
  });

  it('Cancel closes the form and returns focus to Add a subject', async () => {
    render(<SubjectList {...props([ds])} />);
    await user().click(screen.getByRole('button', { name: 'Add a subject' }));
    await user().click(screen.getByRole('button', { name: 'Cancel' }));
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add a subject' }));
    });
    expect(store.addSubject).not.toHaveBeenCalled();
  });

  it('a write that fails says SYS-900 and is reported', async () => {
    store.addSubject.mockRejectedValue(new Error('quota'));
    render(<SubjectList {...props([ds])} />);
    await user().click(screen.getByRole('button', { name: 'Add a subject' }));
    await user().type(screen.getByRole('textbox', { name: 'Subject name' }), 'Seminar');
    await user().click(screen.getByRole('button', { name: 'Save' }));
    // In the form, above its buttons, and nowhere else.
    const form = within(screen.getByRole('form'));
    expect((await form.findByRole('alert')).textContent).toContain('Something unexpected happened');
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Report this problem' }).getAttribute('href')).toBe(
      '/help/errors/SYS-900',
    );
    await vi.waitFor(() => {
      expect(sentry.reportError).toHaveBeenCalledWith(expect.any(Error), 'SYS-900');
    });
    // The form stays, with what was typed, until it is closed; the note goes with it.
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Subject name' }).value).toBe(
      'Seminar',
    );
    await user().click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText(/Something unexpected happened/)).toBeNull();
  });
});

describe('ONB-F-006 editing, archiving and restoring', () => {
  it('edits a subject in its place in the list', async () => {
    store.editSubject.mockResolvedValue({ ...ds, name: 'DSA' });
    render(<SubjectList {...props([ds, lab])} />);
    await user().click(screen.getByRole('button', { name: 'Edit Data Structures' }));
    const form = screen.getByRole('form', { name: 'Edit subject' });
    expect(form.closest('li')?.nextElementSibling?.textContent).toContain('Data Structures Lab');
    const name = within(form).getByRole('textbox', { name: 'Subject name' });
    expect(document.activeElement).toBe(name);
    await user().clear(name);
    await user().type(name, 'DSA');
    await user().click(within(form).getByRole('button', { name: 'Save' }));
    await vi.waitFor(() => {
      expect(store.editSubject).toHaveBeenCalledWith(USER, ds, {
        name: 'DSA',
        code: 'CA701',
        type: 'theory',
        targetPercent: 75,
        lectureHours: null,
        credits: null,
        colorIndex: 0,
      });
    });
    expect(status()).toBe('DSA saved.');
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Edit Data Structures' }),
      );
    });
  });

  it('Cancel closes an edit and returns focus to that subject’s Edit', async () => {
    render(<SubjectList {...props([ds, lab])} />);
    await user().click(screen.getByRole('button', { name: 'Edit Data Structures Lab' }));
    await user().click(screen.getByRole('button', { name: 'Cancel' }));
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Edit Data Structures Lab' }),
      );
    });
    expect(store.editSubject).not.toHaveBeenCalled();
  });

  it('says that it saved again, when the words are the same as before', async () => {
    const write = later<SubjectRow>();
    store.editSubject.mockResolvedValueOnce(ds).mockReturnValueOnce(write.promise);
    render(<SubjectList {...props([ds])} />);
    for (const said of ['Data Structures saved.', '']) {
      await user().click(screen.getByRole('button', { name: 'Edit Data Structures' }));
      await user().click(screen.getByRole('button', { name: 'Save' }));
      await vi.waitFor(() => {
        expect(status()).toBe(said);
      });
    }
    write.settle(ds);
    await vi.waitFor(() => {
      expect(status()).toBe('Data Structures saved.');
    });
  });

  it('a new subject’s form stays, with its words, while another one is archived', async () => {
    store.setArchived.mockResolvedValue(lab);
    render(<SubjectList {...props([ds, lab])} />);
    await user().click(screen.getByRole('button', { name: 'Add a subject' }));
    await user().type(screen.getByRole('textbox', { name: 'Subject name' }), 'Seminar');
    await user().click(screen.getByRole('button', { name: 'Archive Data Structures Lab' }));
    await vi.waitFor(() => {
      expect(status()).toBe('Data Structures Lab archived.');
    });
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Subject name' }).value).toBe(
      'Seminar',
    );
  });

  it('an edit ends when another device archives its subject, and says why', async () => {
    const view = render(<SubjectList {...props([ds, lab])} />);
    await user().click(screen.getByRole('button', { name: 'Edit Data Structures' }));
    view.rerender(
      <SubjectList {...props([{ ...ds, archived_at: '2026-09-15T05:00:00Z' }, lab])} />,
    );
    expect(screen.queryByRole('form')).toBeNull();
    expect(status()).toBe('Data Structures archived.');
    // Restored there, it is in the list again, and its form isn't open.
    view.rerender(<SubjectList {...props([ds, lab])} />);
    expect(screen.queryByRole('form')).toBeNull();
  });

  it('nothing else starts until a save has ended and closed its form', async () => {
    const write = later<SubjectRow>();
    store.editSubject.mockReturnValue(write.promise);
    render(<SubjectList {...props([ds, lab])} />);
    await user().click(screen.getByRole('button', { name: 'Edit Data Structures' }));
    await user().click(screen.getByRole('button', { name: 'Save' }));
    await user().click(screen.getByRole('button', { name: 'Edit Data Structures Lab' }));
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Subject name' }).value).toBe(
      'Data Structures',
    );
    await user().click(screen.getByRole('button', { name: 'Archive Data Structures Lab' }));
    expect(store.setArchived).not.toHaveBeenCalled();
    write.settle(ds);
    await vi.waitFor(() => {
      expect(screen.queryByRole('form')).toBeNull();
    });
  });

  it('SYS-900 an archive that fails says so below the list, not in an open form', async () => {
    store.setArchived.mockRejectedValue(new Error('quota'));
    render(<SubjectList {...props([ds, lab])} />);
    await user().click(screen.getByRole('button', { name: 'Edit Data Structures' }));
    await user().click(screen.getByRole('button', { name: 'Archive Data Structures Lab' }));
    expect((await screen.findByRole('alert')).textContent).toContain('(SYS-900)');
    expect(within(screen.getByRole('form')).queryByRole('alert')).toBeNull();
    expect(status()).toBe('');
  });

  it('SYS-900 a save that fails after another device archived its subject says so', async () => {
    const write = later<SubjectRow>();
    store.editSubject.mockReturnValue(write.promise);
    const view = render(<SubjectList {...props([ds, lab])} />);
    await user().click(screen.getByRole('button', { name: 'Edit Data Structures' }));
    await user().click(screen.getByRole('button', { name: 'Save' }));
    view.rerender(
      <SubjectList {...props([{ ...ds, archived_at: '2026-09-15T05:00:00Z' }, lab])} />,
    );
    expect(screen.queryByRole('form')).toBeNull();
    write.fail(new Error('quota'));
    expect((await screen.findByRole('alert')).textContent).toContain('(SYS-900)');
  });

  it('archives a subject, then restores it, with focus on the moved subject', async () => {
    const archivedDs = { ...ds, archived_at: '2026-09-15T05:00:00Z' };
    store.setArchived.mockResolvedValueOnce(archivedDs).mockResolvedValueOnce(ds);
    const view = render(<SubjectList {...props([ds, lab])} />);
    await user().click(screen.getByRole('button', { name: 'Archive Data Structures' }));
    await vi.waitFor(() => {
      expect(store.setArchived).toHaveBeenCalledWith(USER, ds.id, true);
    });
    await vi.waitFor(() => {
      expect(status()).toBe('Data Structures archived.');
    });
    view.rerender(<SubjectList {...props([archivedDs, lab])} />);
    const restore = screen.getByRole('button', { name: 'Restore Data Structures' });
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(restore);
    });

    await user().click(restore);
    await vi.waitFor(() => {
      expect(store.setArchived).toHaveBeenLastCalledWith(USER, ds.id, false);
    });
    await vi.waitFor(() => {
      expect(status()).toBe('Data Structures restored.');
    });
    view.rerender(<SubjectList {...props([ds, lab])} />);
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Edit Data Structures' }),
      );
    });
  });
});
