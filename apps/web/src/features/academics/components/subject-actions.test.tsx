// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { later } from '../../../test/later';
import { subjectRow } from '../../../test/subject-row';
import type { SubjectRow } from '../subject-store';
import type { SubjectActionsProps } from './subject-actions';

// 8.4 on a subject's page: "Edit subject" in a sheet, "Archive" and "Restore". The form itself is
// proved in subject-form.test.tsx, and the sheet's movement and focus in packages/ui.

vi.hoisted(() => {
  // The onboarding module's entry also brings its pages, which read the public variables.
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'ci-placeholder-anon-key-not-a-secret');
});
vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('../../../lib/sync/sync-provider', () => ({
  useDeviceSync: () => ({ userId: 'user-1', generation: 0 }),
}));
const store = vi.hoisted(() => ({
  watchSubjects: vi.fn(),
  editSubject: vi.fn(),
  setArchived: vi.fn(),
}));
vi.mock('../subject-store', () => store);
vi.mock('../../../lib/sentry/report', () => ({ reportError: vi.fn() }));
/** The sheet's chunk. */
const chunk = vi.hoisted(() => ({ asked: 0, arrival: Promise.resolve<unknown>(undefined) }));
vi.mock('./subject-sheet', async (original) => {
  chunk.asked += 1;
  await chunk.arrival;
  return original();
});

const { subjectsCopy } = await import('./copy-server');
const { SubjectActions } = await import('./subject-actions');

const copy = await subjectsCopy();
const ds = subjectRow('ds', 'Data Structures', { code: 'CA701', credits: 4, color_index: 2 });
const lab = subjectRow('lab', 'Data Structures Lab', { code: 'CA705', type: 'lab' });
const away = { archived_at: '2026-09-15T05:00:00Z' };

const user = userEvent.setup();
const button = (name: string) => screen.getByRole('button', { name });
const sheet = () => within(screen.getByRole('dialog', { name: 'Edit subject' }));
const field = (name: string) => sheet().getByRole<HTMLInputElement>('textbox', { name });
const status = () => screen.getByRole('status', { hidden: true }).textContent;

const actions = (subject: SubjectRow, change: Partial<SubjectActionsProps> = {}) => (
  <SubjectActions copy={copy} subject={subject} minAttendancePercent={75} {...change} />
);

async function openSheet() {
  await user.click(button('Edit subject'));
  await screen.findByRole('dialog');
}

async function sheetGone() {
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).toBeNull();
  });
}

// What the chunk brings, so that the first test doesn't wait for it.
beforeAll(async () => {
  await Promise.all([import('@attendo/ui/components/sheet'), import('./subject-form')]);
}, 30_000);
beforeEach(() => {
  // Not in jsdom, where nothing moves.
  Element.prototype.getAnimations = () => [];
  for (const mock of Object.values(store)) mock.mockReset();
  store.watchSubjects.mockImplementation(
    (_user: string, _term: string, listener: (rows: SubjectRow[]) => void) => {
      listener([ds, lab]);
      return () => undefined;
    },
  );
});
afterEach(cleanup);

describe('8.4 Edit subject', () => {
  it('PERF-N-007 9.12 waits for the sheet’s chunk, and asks for it again', async () => {
    render(actions(ds));
    expect(chunk.asked).toBe(0);
    let arrival = later<unknown>();
    chunk.arrival = arrival.promise;
    await user.click(button('Edit subject'));
    expect(button('Edit subject').getAttribute('aria-busy')).toBe('true');
    arrival.fail(new Error('Failed to load a chunk'));
    const note = await screen.findByRole('alert');
    expect(note.textContent).toContain('Something unexpected happened. (SYS-900)');
    expect(button('Edit subject').getAttribute('aria-busy')).toBeNull();

    arrival = later<unknown>();
    chunk.arrival = arrival.promise;
    await user.click(within(note).getByRole('button', { name: 'Try again' }));
    expect(document.activeElement).toBe(button('Edit subject'));
    expect(screen.queryByRole('alert')).toBeNull();
    arrival.fail(new Error('Failed to load a chunk'));
    await screen.findByRole('alert');
    // As the button itself does.
    arrival = later<unknown>();
    chunk.arrival = arrival.promise;
    await user.click(button('Edit subject'));
    expect(screen.queryByRole('alert')).toBeNull();
    arrival.settle(undefined);
    await screen.findByRole('dialog', { name: 'Edit subject' });
    expect(chunk.asked).toBe(3);
  });

  it('opens with the subject as it is, saves it on the device, closes and says so', async () => {
    const write = later<SubjectRow>();
    store.editSubject.mockReturnValue(write.promise);
    render(actions(ds, { minAttendancePercent: 80 }));
    await openSheet();
    expect(field('Subject name').value).toBe('Data Structures');
    expect(field('Target (%)').value).toBe('75');
    expect(sheet().getByText("Your college's minimum is 80%.")).toBeTruthy();
    await user.clear(field('Target (%)'));
    await user.type(field('Target (%)'), '85');
    await user.click(sheet().getByRole('button', { name: 'Save' }));
    expect(sheet().getByRole('button', { name: 'Save' }).getAttribute('aria-busy')).toBe('true');
    write.settle(ds);
    await sheetGone();
    expect(store.editSubject).toHaveBeenCalledExactlyOnceWith('user-1', ds, {
      name: 'Data Structures',
      code: 'CA701',
      type: 'theory',
      targetPercent: 85,
      lectureHours: null,
      credits: 4,
      colorIndex: 2,
    });
    expect(status()).toBe('Data Structures saved.');
    expect(document.activeElement).toBe(button('Edit subject'));
  });

  it('A11Y-N-001 what a save did is heard while the sheet still hides the page', () => {
    render(actions(ds));
    // Radix leaves only what has this attribute itself; a role that implies it isn't enough.
    expect(screen.getByRole('status').getAttribute('aria-live')).toBe('polite');
  });

  it('a code that another subject of the term has isn’t saved', async () => {
    render(actions(ds));
    await openSheet();
    expect(store.watchSubjects.mock.lastCall?.slice(0, 2)).toEqual(['user-1', 'sem-1']);
    await user.clear(field('Code (optional)'));
    await user.type(field('Code (optional)'), 'ca705');
    await user.click(sheet().getByRole('button', { name: 'Save' }));
    expect(sheet().getByRole('alert').textContent).toBe(
      'Two subjects have the same code. Change one.',
    );
    expect(store.editSubject).not.toHaveBeenCalled();
  });

  it('a subject without a term can be edited too', async () => {
    store.editSubject.mockResolvedValue(ds);
    render(actions({ ...ds, term_id: null }));
    await openSheet();
    await user.click(sheet().getByRole('button', { name: 'Save' }));
    await sheetGone();
    expect(store.editSubject).toHaveBeenCalledOnce();
    expect(store.watchSubjects).not.toHaveBeenCalled();
  });

  it('SYS-900 a save that fails says so in the sheet, which keeps what was typed until it closes', async () => {
    store.editSubject.mockRejectedValue(new Error('QuotaExceededError'));
    render(actions(ds));
    await openSheet();
    await user.type(field('Subject name'), ' 1');
    await user.click(sheet().getByRole('button', { name: 'Save' }));
    const note = await sheet().findByRole('alert');
    expect(note.textContent).toContain('Something unexpected happened. (SYS-900)');
    // Not on the page behind it too.
    expect(screen.getAllByRole('alert', { hidden: true })).toHaveLength(1);
    // Above the buttons, so that it is in sight beside the one that was pressed.
    const cancel = sheet().getByRole('button', { name: 'Cancel' });
    expect(note.compareDocumentPosition(cancel)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(field('Subject name').value).toBe('Data Structures 1');
    expect(status()).toBe('');

    await user.click(cancel);
    await sheetGone();
    expect(screen.queryByRole('alert')).toBeNull();
    await openSheet();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(field('Subject name').value).toBe('Data Structures');
  });

  it('what another device changes while the sheet is open isn’t the student’s own change', async () => {
    store.editSubject.mockResolvedValue(ds);
    const view = render(actions(ds));
    await openSheet();
    const renamed = { ...ds, name: 'Data Structures and Applications' };
    view.rerender(actions(renamed));
    expect(field('Subject name').value).toBe('Data Structures');
    await user.click(sheet().getByRole('button', { name: 'Save' }));
    await sheetGone();
    // The store writes only what differs from the subject that the sheet opened with.
    expect(store.editSubject.mock.lastCall?.[1]).toBe(ds);
    await openSheet();
    expect(field('Subject name').value).toBe('Data Structures and Applications');
  });

  it('ATT-302 the sheet closes when another device archives the subject, and says why', async () => {
    const view = render(actions(ds));
    await openSheet();
    view.rerender(actions({ ...ds, ...away }));
    await sheetGone();
    expect(status()).toBe('Data Structures archived.');
    expect(document.activeElement).toBe(button('Restore'));
    view.rerender(actions(ds));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('8.4 Archive and Restore', () => {
  it('ATT-302 archives at once and restores, with the focus on the button that undoes it', async () => {
    store.setArchived.mockResolvedValue(ds);
    const view = render(actions(ds));
    await user.click(button('Archive'));
    expect(store.setArchived).toHaveBeenLastCalledWith('user-1', 'ds', true);
    await waitFor(() => {
      expect(status()).toBe('Data Structures archived.');
    });
    view.rerender(actions({ ...ds, ...away }));
    expect(document.activeElement).toBe(button('Restore'));
    // An archived subject isn't edited.
    expect(screen.getAllByRole('button')).toHaveLength(1);

    await user.click(button('Restore'));
    expect(store.setArchived).toHaveBeenLastCalledWith('user-1', 'ds', false);
    await waitFor(() => {
      expect(status()).toBe('Data Structures restored.');
    });
    view.rerender(actions(ds));
    expect(document.activeElement).toBe(button('Archive'));
    expect(button('Edit subject')).toBeTruthy();
  });

  it('SYS-900 one that fails says so on the page, until the next change', async () => {
    const write = later<SubjectRow>();
    store.setArchived
      .mockRejectedValueOnce(new Error('QuotaExceededError'))
      .mockReturnValueOnce(write.promise);
    render(actions(ds));
    await user.click(button('Archive'));
    expect((await screen.findByRole('alert')).textContent).toContain('(SYS-900)');
    expect(status()).toBe('');
    await user.click(button('Archive'));
    expect(screen.queryByRole('alert')).toBeNull();
    // A second press while that one is on its way changes nothing.
    await user.click(button('Archive'));
    write.settle(ds);
    await waitFor(() => {
      expect(status()).toBe('Data Structures archived.');
    });
    expect(store.setArchived).toHaveBeenCalledTimes(2);
  });

  it('SYS-900 the sheet that opens after one says nothing of it', async () => {
    store.setArchived.mockRejectedValue(new Error('QuotaExceededError'));
    render(actions(ds));
    await user.click(button('Archive'));
    await screen.findByRole('alert');
    await openSheet();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
