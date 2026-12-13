'use client';
import type { SyncChip } from '@attendo/sync';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react';
import { startSync, type SyncSession } from './coordinate';

// The data layer under /app (spec 4.4, 4.6): TanStack Query for shared data read online, and the
// sync engine for personal data, run by one tab at a time (coordinate.ts). The chip's state is
// shared through context; null until the engine has reported. The user's preferences row is
// followed into the device's appearance copy (SET-F-010). Screens that save ask for a sync, and
// sign-out stops all of it first (4.4.9); when another tab signs the user out, this one leaves
// for /sign-in, so nothing here opens the database again.

const SyncChipContext = createContext<SyncChip | null>(null);

/** What a screen may ask of the device's sync. */
export interface DeviceSync {
  userId: string;
  /** Push, then pull, now (after a screen saves). */
  sync(): void;
  /**
   * Sign-out (4.4.9): stops following the preferences, stops sync here and in the user's other
   * tabs, runs `clear` (deleting the device database) once no engine has it open, and clears
   * the query cache.
   */
  leave(clear: () => Promise<void>): Promise<void>;
  /** Starts again after a sign-out that failed. */
  rejoin(): void;
}

const DeviceSyncContext = createContext<DeviceSync | null>(null);

/** The sync chip's state (4.4.8), or null before the first report. */
export function useSyncChip(): SyncChip | null {
  return use(SyncChipContext);
}

/** The device's sync, for screens inside the app shell. */
export function useDeviceSync(): DeviceSync {
  const device = use(DeviceSyncContext);
  if (device === null) throw new Error('useDeviceSync needs a SyncProvider around it.');
  return device;
}

function report(error: unknown): void {
  void import('../sentry/report')
    .then(({ reportError }) => {
      reportError(error, 'SYS-900');
    })
    .catch(() => undefined);
}

/** Follows the preferences row; its own chunk, after the shell. Returns the stop. */
function followPreferences(userId: string): () => void {
  let stop: (() => void) | null = null;
  let stopped = false;
  import('../appearance/device-preferences')
    .then(({ watchPreferences }) => {
      if (!stopped) stop = watchPreferences(userId, report);
    })
    .catch(report);
  return () => {
    stopped = true;
    stop?.();
  };
}

interface Running {
  session: SyncSession;
  unfollow: () => void;
}

/** A full load of /sign-in: nothing of the user stays in memory. */
function loadSignIn(): void {
  window.location.replace('/sign-in');
}

export interface SyncProviderProps {
  userId: string;
  children: ReactNode;
  /** Another tab signed the user out: a full load of /sign-in (tests pass their own). */
  onSignedOutElsewhere?: () => void;
}

export function SyncProvider({
  userId,
  children,
  onSignedOutElsewhere = loadSignIn,
}: SyncProviderProps) {
  // PERF-N-008: shared data is fresh for 60 s unless a query says otherwise.
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } }),
  );
  const [chip, setChip] = useState<SyncChip | null>(null);
  // A new start after a failed sign-out.
  const [generation, setGeneration] = useState(0);
  const running = useRef<Running | null>(null);

  useEffect(() => {
    const unfollow = followPreferences(userId);
    const session = startSync(userId, {
      onChip: setChip,
      // Another tab is signing the user out: stop reading the database it is about to delete,
      // and leave.
      onSignOut() {
        unfollow();
        queryClient.clear();
        try {
          window.sessionStorage.clear();
        } catch {
          // Storage is off: there is nothing in it.
        }
        onSignedOutElsewhere();
      },
    });
    const current = { session, unfollow };
    running.current = current;
    return () => {
      if (running.current === current) running.current = null;
      unfollow();
      void session.stop();
    };
  }, [userId, generation, queryClient, onSignedOutElsewhere]);

  const device: DeviceSync = {
    userId,
    sync() {
      running.current?.session.sync();
    },
    async leave(clear) {
      const current = running.current;
      running.current = null;
      if (current === null) {
        await clear();
      } else {
        current.unfollow();
        await current.session.signOut(clear);
      }
      queryClient.clear();
    },
    rejoin() {
      setGeneration((value) => value + 1);
    },
  };

  return (
    <QueryClientProvider client={queryClient}>
      <DeviceSyncContext value={device}>
        <SyncChipContext value={chip}>{children}</SyncChipContext>
      </DeviceSyncContext>
    </QueryClientProvider>
  );
}
