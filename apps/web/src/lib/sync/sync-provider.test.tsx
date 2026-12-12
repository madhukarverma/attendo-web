// @vitest-environment jsdom
import type { SyncChip } from '@attendo/sync';
import { useQueryClient } from '@tanstack/react-query';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// The provider starts sync for the signed-in user, shares the chip, and gives the pages a query
// client (spec 4.4, 4.6).

const coordinate = vi.hoisted(() => {
  const report: (chip: SyncChip) => void = () => undefined;
  return { report, stop: vi.fn(), startSync: vi.fn() };
});
vi.mock('./coordinate', () => ({
  startSync: coordinate.startSync.mockImplementation(
    (_userId: string, onChip: (chip: SyncChip) => void) => {
      coordinate.report = onChip;
      return coordinate.stop;
    },
  ),
}));

const { SyncProvider, useSyncChip } = await import('./sync-provider');

function Probe() {
  const chip = useSyncChip();
  const client = useQueryClient();
  return (
    <p>
      {chip?.state ?? 'none'} {String(client.getDefaultOptions().queries?.staleTime)}
    </p>
  );
}

afterEach(cleanup);

describe('4.4.8 the sync provider', () => {
  it('starts sync for the user, shares its chip, and stops on unmount', () => {
    const { unmount } = render(
      <SyncProvider userId="user-1">
        <Probe />
      </SyncProvider>,
    );
    expect(coordinate.startSync).toHaveBeenCalledWith('user-1', expect.any(Function));
    expect(screen.getByText('none 60000')).toBeTruthy();
    act(() => {
      coordinate.report({ state: 'offline' });
    });
    expect(screen.getByText('offline 60000')).toBeTruthy();
    unmount();
    expect(coordinate.stop).toHaveBeenCalledTimes(1);
  });
});
