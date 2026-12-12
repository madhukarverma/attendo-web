'use client';
import type { SyncChip } from '@attendo/sync';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { startSync } from './coordinate';

// The data layer under /app (spec 4.4, 4.6): TanStack Query for shared data read online, and the
// sync engine for personal data, run by one tab at a time (coordinate.ts). The chip's state is
// shared through context; null until the engine has reported.

const SyncChipContext = createContext<SyncChip | null>(null);

/** The sync chip's state (4.4.8), or null before the first report. */
export function useSyncChip(): SyncChip | null {
  return use(SyncChipContext);
}

export function SyncProvider({ userId, children }: { userId: string; children: ReactNode }) {
  // PERF-N-008: shared data is fresh for 60 s unless a query says otherwise.
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } }),
  );
  const [chip, setChip] = useState<SyncChip | null>(null);
  useEffect(() => startSync(userId, setChip), [userId]);
  return (
    <QueryClientProvider client={queryClient}>
      <SyncChipContext value={chip}>{children}</SyncChipContext>
    </QueryClientProvider>
  );
}
