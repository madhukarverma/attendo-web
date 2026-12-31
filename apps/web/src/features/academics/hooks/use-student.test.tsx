// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { createQueryClient } from '../../../lib/sync/query-client';
import type { College, Student } from '../student-queries';

// Spec 4.6, 9.12 (Stage 2 clarification t): the student and their college for the app's screens,
// from the copy on the device while the server is asked again.

const USER = 'user-1';
vi.mock('../../../lib/sync/sync-provider', () => ({ useDeviceSync: () => ({ userId: USER }) }));
const server = vi.hoisted(() => ({ fetchStudent: vi.fn(), fetchCollege: vi.fn() }));
vi.mock('../student-data', () => server);
const sync = vi.hoisted(() => ({ syncNow: vi.fn() }));
vi.mock('../../../lib/sync/device-write', () => sync);
const device = vi.hoisted(() => ({ hasSubjects: vi.fn() }));
vi.mock('../subject-store', () => device);
const sentry = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('../../../lib/sentry/report', () => sentry);

const { useAskAgain, useRefreshStudent, useStudent } = await import('./use-student');
const { studentQuery } = await import('../student-queries');

const asha: Student = {
  displayName: 'Asha Rao',
  institutionId: 'nitt',
  programmeId: 'mca',
  term: { id: 'sem-1', semester: 1, startsOn: '2026-08-13', endsOn: '2026-12-17' },
};
const nitt: College = {
  timezone: 'Asia/Kolkata',
  weekendDays: [6, 7],
  minAttendancePercent: 75,
  courses: [],
};

let client = createQueryClient();
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);
const show = () =>
  renderHook(() => ({ data: useStudent(), refresh: useRefreshStudent() }), { wrapper });

beforeEach(() => {
  client = createQueryClient();
  server.fetchStudent.mockReset().mockResolvedValue(asha);
  server.fetchCollege.mockReset().mockResolvedValue(nitt);
  sync.syncNow.mockReset().mockResolvedValue(null);
  device.hasSubjects.mockReset().mockResolvedValue(false);
  sentry.reportError.mockReset();
});
afterEach(() => {
  cleanup();
  client.clear();
});

describe('4.6 the student and their college', () => {
  it('4.6 is loading until both have answered', async () => {
    const { result } = show();
    expect(result.current.data).toEqual({ state: 'loading' });
    await waitFor(() => {
      expect(result.current.data).toEqual({
        state: 'ready',
        value: { student: asha, college: nitt },
      });
    });
    expect(server.fetchCollege).toHaveBeenCalledExactlyOnceWith(USER, 'nitt', 'mca');
  });

  it('ONB-F-006 has no college to ask about until the student has chosen one', async () => {
    const undecided = { ...asha, programmeId: null, term: null };
    server.fetchStudent.mockResolvedValue(undecided);
    const { result } = show();
    await waitFor(() => {
      expect(result.current.data).toEqual({
        state: 'ready',
        value: { student: undecided, college: null },
      });
    });
    expect(server.fetchCollege).not.toHaveBeenCalled();
  });

  it('9.12 a first answer that fails says so, and "Try again" asks again', async () => {
    server.fetchCollege.mockRejectedValueOnce(new Error('permission denied'));
    const { result } = show();
    await waitFor(() => {
      expect(result.current.data.state).toBe('failed');
    });
    const { data } = result.current;
    act(() => {
      if (data.state === 'failed') data.retry();
    });
    await waitFor(() => {
      expect(result.current.data.state).toBe('ready');
    });
    expect(server.fetchStudent).toHaveBeenCalledTimes(1);
  });

  it("PERF-N-008 asks for the student after a minute, for the college's rules after a day", async () => {
    const minutesAgo = Date.now() - 2 * 60 * 1000;
    client.setQueryData(['student', USER], asha, { updatedAt: minutesAgo });
    client.setQueryData(['college', 'nitt', 'mca'], nitt, { updatedAt: minutesAgo });
    show();
    await waitFor(() => {
      expect(server.fetchStudent).toHaveBeenCalledTimes(1);
    });
    expect(server.fetchCollege).not.toHaveBeenCalled();
  });

  it("PERF-N-008 shows the device's copy at once, and keeps it when a refresh fails", async () => {
    const lastWeek = Date.now() - 7 * 24 * 60 * 60 * 1000;
    client.setQueryData(['student', USER], asha, { updatedAt: lastWeek });
    client.setQueryData(['college', 'nitt', 'mca'], nitt, { updatedAt: lastWeek });
    server.fetchStudent.mockRejectedValue(new Error('server error'));
    server.fetchCollege.mockRejectedValue(new Error('server error'));
    const { result } = show();
    expect(result.current.data.state).toBe('ready');
    await waitFor(() => {
      expect(client.getQueryState(['college', 'nitt', 'mca'])?.status).toBe('error');
    });
    expect(result.current.data).toEqual({
      state: 'ready',
      value: { student: asha, college: nitt },
    });
  });

  it('ONB-F-006 Settings has the student asked for again, however fresh the copy is', async () => {
    const { result } = show();
    await waitFor(() => {
      expect(result.current.data.state).toBe('ready');
    });
    const moved = { ...asha, term: { id: 'sem-2', startsOn: '2027-01-04', endsOn: '2027-05-14' } };
    server.fetchStudent.mockResolvedValue(moved);
    act(() => {
      void result.current.refresh();
    });
    await waitFor(() => {
      expect(result.current.data).toMatchObject({ value: { student: moved } });
    });
    // A refresh that fails keeps it, and doesn't throw at Settings.
    server.fetchStudent.mockRejectedValue(new Error('server error'));
    act(() => {
      void result.current.refresh();
    });
    await waitFor(() => {
      expect(client.getQueryState(studentQuery(USER).queryKey)?.status).toBe('error');
    });
    expect(result.current.data).toMatchObject({ value: { student: moved } });
  });
});

describe('ACAD-F-002 before a term without subjects counts as empty', () => {
  const ask = (termId: string | null, empty: boolean) =>
    renderHook(
      (props: { termId: string | null; empty: boolean }) => useAskAgain(props.termId, props.empty),
      { wrapper, initialProps: { termId, empty } },
    );

  it('ACAD-F-002 a term with subjects asks nothing', () => {
    expect(ask('sem-1', false).result.current).toBe(false);
    expect(sync.syncNow).not.toHaveBeenCalled();
  });

  it('ACAD-F-002 syncs, then asks for the student, once for each time it is empty', async () => {
    const { result, rerender } = ask('sem-1', true);
    expect(result.current).toBe(true);
    await waitFor(() => {
      expect(result.current).toBe(false);
    });
    expect(sync.syncNow).toHaveBeenCalledExactlyOnceWith(USER);
    expect(server.fetchStudent).toHaveBeenCalledTimes(1);
    server.fetchStudent.mockResolvedValue({ ...asha, term: { ...asha.term, id: 'sem-2' } });
    rerender({ termId: 'sem-2', empty: true });
    expect(result.current).toBe(true);
    await waitFor(() => {
      expect(result.current).toBe(false);
    });
    expect(sync.syncNow).toHaveBeenCalledTimes(2);
  });

  it('ACAD-F-002 what the server brought is waited for: subjects, or another term', async () => {
    // The screen hears of both a moment after they are here.
    const answered = () => act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    device.hasSubjects.mockResolvedValue(true);
    const { result, rerender } = ask('sem-1', true);
    await answered();
    expect(device.hasSubjects).toHaveBeenCalledExactlyOnceWith(USER, 'sem-1');
    expect(result.current).toBe(true);
    rerender({ termId: 'sem-1', empty: false });
    expect(result.current).toBe(false);

    device.hasSubjects.mockResolvedValue(false);
    server.fetchStudent.mockResolvedValue({ ...asha, term: { ...asha.term, id: 'sem-2' } });
    rerender({ termId: 'sem-1', empty: true });
    await answered();
    expect(result.current).toBe(true);
  });

  it('SYNC-201 without a connection it is what it is', async () => {
    client.setQueryData(studentQuery(USER).queryKey, asha);
    sync.syncNow.mockResolvedValue('SYNC-201');
    const { result } = ask('sem-1', true);
    await waitFor(() => {
      expect(result.current).toBe(false);
    });
    expect(server.fetchStudent).not.toHaveBeenCalled();
  });

  it('SYNC-201 a server that never answers is waited for no longer than 8 seconds', async () => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    sync.syncNow.mockReturnValue(new Promise(() => undefined));
    const { result } = ask('sem-1', true);
    await act(() => vi.advanceTimersByTimeAsync(7_900));
    expect(result.current).toBe(true);
    await act(() => vi.advanceTimersByTimeAsync(200));
    expect(result.current).toBe(false);
    expect(sentry.reportError).not.toHaveBeenCalled();
  });

  it('SYS-900 a device that fails is reported, and the page still goes on', async () => {
    sync.syncNow.mockRejectedValue(new Error('read failed'));
    const { result } = ask('sem-1', true);
    await waitFor(() => {
      expect(result.current).toBe(false);
    });
    await waitFor(() => {
      expect(sentry.reportError).toHaveBeenCalled();
    });
  });
});
