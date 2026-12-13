// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SubjectRow } from '../subject-store';
import type { SubjectListProps } from './subject-list';

// ONB-F-006: the term's subjects in Settings › Academics. Each change is written on the device
// (the store) and sync is asked to push it; the form keeps onboarding's checks; focus follows
// the subject a change moved; what changed is announced; a failed write says SYS-900.

vi.hoisted(() => {
  // The onboarding module's entry also brings its pages, which read the public variables.
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'ci-placeholder-anon-key-not-a-secret');
});
vi.mock('next-intl/server', () => import('../../../test/intl'));
const device = vi.hoisted(() => ({ sync: vi.fn() }));
vi.mock('../../../lib/sync/sync-provider', () => ({ useDeviceSync: () => device }));
const store = vi.hoisted(() => ({
  addSubject: vi.fn(),
  editSubject: vi.fn(),
  setArchived: vi.fn(),
}));
vi.mock('../subject-store', () => store);
const sentry = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('../../../lib/sentry/report', () => sentry);

const { academicsCopy } = await import('./copy-server');
const { onboardingCopy } = await import('../../onboarding');
const { SubjectList } = await import('./subject-list');

const copy = await academicsCopy();
const fields = (await onboardingCopy()).subjects;
const USER = '0194f3a2-7c1e-7d3b-9a4f-0000000000aa';
const TERM = '0194f3a2-7c1e-7d3b-9a4f-000000000020';

let counter = 0;
function row(name: string, change: Partial<SubjectRow> = {}): SubjectRow {
  counter += 1;
  return {
    id: `0194f3a2-7c1e-7d3b-9a4f-${String(counter).padStart(12, '0')}`,
    user_id: USER,
    term_id: TERM,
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

const ds = row('Data Structures', { code: 'CA701' });
const lab = row('Data Structures Lab', { code: 'CA705', type: 'lab' });
const old = row('Mini Project', {
  code: 'CA799',
  type: 'other',
  archived_at: '2026-09-15T04:00:00Z',
});

function props(rows: SubjectRow[]): SubjectListProps {
  return {
    copy,
    fields,
    semesterName: 'Semester I',
    userId: USER,
    termId: TERM,
    targetPercent: 75,
    rows,
  };
}

function status() {
  return screen.getByRole('status').textContent;
}

const user = () => userEvent.setup();

beforeEach(() => {
  for (const mock of [...Object.values(store), device.sync, sentry.reportError]) mock.mockReset();
});
afterEach(cleanup);

describe('ONB-F-006 the list', () => {
  it('shows each subject with its code and type, and the archived ones apart', () => {
    render(<SubjectList {...props([ds, lab, old])} />);
    expect(screen.getByText(/Your subjects for Semester I\./)).toBeTruthy();
    const lists = screen.getAllByRole('list');
    const current = lists[0];
    if (current === undefined) throw new Error('no list');
    expect(
      within(current)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      expect.stringContaining('CA701 Data Structures Theory'),
      expect.stringContaining('CA705 Data Structures Lab Lab'),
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
  it('checks the fields as onboarding does, then saves it on the device and asks for a push', async () => {
    const added = row('Research Methods', { code: 'RM01', type: 'lab' });
    store.addSubject.mockResolvedValue(added);
    const view = render(<SubjectList {...props([ds])} />);
    await user().click(screen.getByRole('button', { name: 'Add a subject' }));
    const name = screen.getByRole('textbox', { name: 'Subject name' });
    expect(document.activeElement).toBe(name);

    await user().click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('alert').textContent).toBe('Give the subject a name.');
    expect(name.getAttribute('aria-describedby')).toBe(screen.getByRole('alert').id);
    expect(store.addSubject).not.toHaveBeenCalled();

    await user().type(name, 'Research Methods');
    const code = screen.getByRole('textbox', { name: 'Code (optional)' });
    await user().type(code, 'ca701');
    await user().click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('alert').textContent).toBe(
      'Two subjects have the same code. Change one.',
    );
    expect(document.activeElement).toBe(code);

    await user().clear(code);
    await user().type(code, ' RM01 ');
    await user().click(screen.getByRole('radio', { name: 'Lab' }));
    await user().click(screen.getByRole('button', { name: 'Save' }));
    await vi.waitFor(() => {
      expect(device.sync).toHaveBeenCalled();
    });
    expect(store.addSubject).toHaveBeenCalledWith(USER, {
      termId: TERM,
      fields: { name: 'Research Methods', code: 'RM01', type: 'lab' },
      targetPercent: 75,
    });
    expect(status()).toBe('Research Methods added.');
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

  it('a write that fails says SYS-900, is reported and asks for no push', async () => {
    store.addSubject.mockRejectedValue(new Error('quota'));
    render(<SubjectList {...props([ds])} />);
    await user().click(screen.getByRole('button', { name: 'Add a subject' }));
    await user().type(screen.getByRole('textbox', { name: 'Subject name' }), 'Seminar');
    await user().click(screen.getByRole('button', { name: 'Save' }));
    await vi.waitFor(() => {
      expect(screen.getByText(/Something unexpected happened/)).toBeTruthy();
    });
    expect(screen.getByRole('link', { name: 'Report this problem' }).getAttribute('href')).toBe(
      '/help/errors/SYS-900',
    );
    await vi.waitFor(() => {
      expect(sentry.reportError).toHaveBeenCalledWith(expect.any(Error), 'SYS-900');
    });
    expect(device.sync).not.toHaveBeenCalled();
    // The form stays, with what was typed.
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Subject name' }).value).toBe(
      'Seminar',
    );
  });
});

describe('ONB-F-006 editing, archiving and restoring', () => {
  it('edits the name, code and type; its own code is no clash', async () => {
    store.editSubject.mockResolvedValue({ ...ds, name: 'DSA' });
    render(<SubjectList {...props([ds, lab])} />);
    await user().click(screen.getByRole('button', { name: 'Edit Data Structures' }));
    const form = screen.getByRole('form', { name: 'Edit subject' });
    const name = within(form).getByRole<HTMLInputElement>('textbox', { name: 'Subject name' });
    expect(name.value).toBe('Data Structures');
    expect(
      within(form).getByRole<HTMLInputElement>('textbox', { name: 'Code (optional)' }).value,
    ).toBe('CA701');
    await user().clear(name);
    await user().type(name, 'DSA');
    await user().click(within(form).getByRole('button', { name: 'Save' }));
    await vi.waitFor(() => {
      expect(store.editSubject).toHaveBeenCalledWith(USER, ds.id, {
        name: 'DSA',
        code: 'CA701',
        type: 'theory',
      });
    });
    expect(device.sync).toHaveBeenCalled();
    expect(status()).toBe('DSA saved.');
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Edit Data Structures' }),
      );
    });
  });

  it("an edit can't take another subject's code", async () => {
    render(<SubjectList {...props([ds, lab])} />);
    await user().click(screen.getByRole('button', { name: 'Edit Data Structures' }));
    const code = screen.getByRole('textbox', { name: 'Code (optional)' });
    await user().clear(code);
    await user().type(code, 'CA705');
    await user().click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('alert').textContent).toBe(
      'Two subjects have the same code. Change one.',
    );
    expect(store.editSubject).not.toHaveBeenCalled();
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
    expect(device.sync).toHaveBeenCalledTimes(1);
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
