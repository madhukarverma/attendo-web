// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createQueryClient } from '../../../lib/sync/query-client';
import type { College, Student } from '../student-queries';

// Spec 4.6, 9.12 (Stage 2 clarification t): the student and their college for the app's screens,
// from the copy on the device while the server is asked again.

const USER = 'user-1';
vi.mock('../../../lib/sync/sync-provider', () => ({ useDeviceSync: () => ({ userId: USER }) }));
const server = vi.hoisted(() => ({ fetchStudent: vi.fn(), fetchCollege: vi.fn() }));
vi.mock('../student-data', () => server);
vi.mock('../../../lib/sentry/report', () => ({ reportError: vi.fn() }));

const { useRefreshStudent, useStudent } = await import('./use-student');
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
      result.current.refresh();
    });
    await waitFor(() => {
      expect(result.current.data).toMatchObject({ value: { student: moved } });
    });
    // A refresh that fails keeps it, and doesn't throw at Settings.
    server.fetchStudent.mockRejectedValue(new Error('server error'));
    act(() => {
      result.current.refresh();
    });
    await waitFor(() => {
      expect(client.getQueryState(studentQuery(USER).queryKey)?.status).toBe('error');
    });
    expect(result.current.data).toMatchObject({ value: { student: moved } });
  });
});
