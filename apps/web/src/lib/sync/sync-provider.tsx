'use client';
import type { SyncChip, SyncSnapshot } from '@attendo/sync';
import { IsRestoringProvider, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react';
import { reportLazily } from '../sentry/report-lazily';
import { startSync, type SyncSession } from './coordinate';
import { onDeviceChange } from './device-changes';
import { followLazily } from './follow-lazily';
import { closePage, holdsSession, reopenPage } from './own-session';

// The data layer under /app (spec 4.4, 4.6): TanStack Query for shared data, read online and kept
// on the device (shared-data.ts), and the sync engine for personal data, run by one tab at a time
// (coordinate.ts). What the engine reports is shared through context; null until it has. The
// user's preferences row is followed into the device's appearance copy (SET-F-010). Whatever a
// screen saves is passed on to the engine
// (device-changes.ts), and sign-out stops all of it first (4.4.9); when another tab signs the user
// out, this one leaves for /sign-in, so nothing here opens the database again. None of it starts on
// a page that isn't the signed-in student's, and that is asked again whenever the tab comes back
// into view (own-session.ts).

const SyncSnapshotContext = createContext<SyncSnapshot | null>(null);

/** What a screen may ask of the device's sync. */
export interface DeviceSync {
  userId: string;
  /** Goes up when sync starts again (rejoin): whoever follows the device's data opens it again. */
  generation: number;
  /** Push, then pull, now. A change saved on this page needs no asking. */
  sync(): void;
  /** Sends the changes that were set aside after 5 refusals again, now (SYNC-204's "Retry"). */
  retry(): Promise<void>;
  /**
   * Sign-out (4.4.9): stops following the preferences and keeping the shared data, stops sync here
   * and in the user's other tabs, runs `clear` (deleting the device database) once no engine has
   * it open, and clears the query cache.
   */
  leave(clear: () => Promise<void>): Promise<void>;
  /** Starts again after a sign-out that failed. */
  rejoin(): void;
}

const DeviceSyncContext = createContext<DeviceSync | null>(null);

/** The sync chip's state (4.4.8), or null before the first report. */
export function useSyncChip(): SyncChip | null {
  return use(SyncSnapshotContext)?.chip ?? null;
}

/**
 * What keeps the student's changes from the server until they do something about it, for the
 * banner (4.4.5): without a session (SYNC-202) no retry of refused changes (SYNC-204) can work.
 */
export function useSyncProblem(): 'SYNC-202' | 'SYNC-204' | null {
  const snapshot = use(SyncSnapshotContext);
  if (snapshot?.lastError === 'SYNC-202') return 'SYNC-202';
  return snapshot !== null && snapshot.dead > 0 ? 'SYNC-204' : null;
}

/** The device's sync, for screens inside the app shell. */
export function useDeviceSync(): DeviceSync {
  const device = use(DeviceSyncContext);
  if (device === null) throw new Error('useDeviceSync needs a SyncProvider around it.');
  return device;
}

/** Follows the preferences row; its own chunk, after the shell. Returns the stop. */
function followPreferences(userId: string): () => void {
  return followLazily(async () => {
    const { watchPreferences } = await import('../appearance/watch-preferences');
    return () => watchPreferences(userId, reportLazily);
  }, reportLazily);
}

/** Keeps the shared data on the device; its own chunk too. Returns the stop. */
function followShared(userId: string, client: QueryClient, onRestored: () => void): () => void {
  return followLazily(
    async () => {
      const { keepSharedData } = await import('./shared-data');
      return () => keepSharedData(userId, client, { onRestored, onError: reportLazily });
    },
    (error) => {
      reportLazily(error);
      onRestored();
    },
  );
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
  // PERF-N-008: shared data is fresh for 60 s unless a query says otherwise. What no screen uses
  // stays too, since the device keeps what is here.
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, gcTime: Infinity } } }),
  );
  const [snapshot, setSnapshot] = useState<SyncSnapshot | null>(null);
  // A new start after a failed sign-out.
  const [generation, setGeneration] = useState(0);
  // The start whose copy of the shared data has been read. Queries wait for it: they open with the
  // copy, and what is still fresh isn't asked for again.
  const [restored, setRestored] = useState(-1);
  const running = useRef<Running | null>(null);

  useEffect(() => {
    if (!holdsSession(userId)) return;
    const stops = [
      followPreferences(userId),
      followShared(userId, queryClient, () => {
        setRestored(generation);
      }),
    ];
    const unfollow = () => {
      for (const stop of stops) stop();
    };
    const session = startSync(userId, {
      onSnapshot: setSnapshot,
      // Another tab is signing the user out: stop reading the database it is about to delete,
      // and leave.
      onSignOut() {
        closePage();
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
    const unlisten = onDeviceChange(() => {
      session.changed();
    });
    const current = { session, unfollow };
    running.current = current;
    return () => {
      if (running.current === current) running.current = null;
      unlisten();
      unfollow();
      void session.stop();
    };
  }, [userId, generation, queryClient, onSignedOutElsewhere]);

  useEffect(() => {
    const askAgain = () => {
      if (document.visibilityState === 'visible') holdsSession(userId);
    };
    window.addEventListener('focus', askAgain);
    document.addEventListener('visibilitychange', askAgain);
    return () => {
      window.removeEventListener('focus', askAgain);
      document.removeEventListener('visibilitychange', askAgain);
    };
  }, [userId]);

  const device: DeviceSync = {
    userId,
    generation,
    sync() {
      running.current?.session.sync();
    },
    async retry() {
      const { retryRefused } = await import('./retry-refused');
      await retryRefused(userId);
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
      closePage();
      queryClient.clear();
    },
    rejoin() {
      reopenPage();
      setGeneration((value) => value + 1);
    },
  };

  return (
    <QueryClientProvider client={queryClient}>
      <IsRestoringProvider value={restored !== generation}>
        <DeviceSyncContext value={device}>
          <SyncSnapshotContext value={snapshot}>{children}</SyncSnapshotContext>
        </DeviceSyncContext>
      </IsRestoringProvider>
    </QueryClientProvider>
  );
}
