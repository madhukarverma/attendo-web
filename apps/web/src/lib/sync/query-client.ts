import { QueryCache, QueryClient } from '@tanstack/react-query';
import { reportLazily } from '../sentry/report-lazily';
import { TryLaterError } from '../supabase/rows';

// The page's TanStack Query client for shared data (spec 4.6; kept on the device by
// shared-data.ts). While the server can't be reached for the student, a query goes on asking, less
// and less often, and its screen says "Still loading. Check your connection." (9.12). Any other
// error ends it at once (supabase-js has already tried a passing one again), is reported once, and
// leaves what the query held before.

export function createQueryClient(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({
      onError(error) {
        // It ends without an answer when its last screen goes.
        if (!(error instanceof TryLaterError)) reportLazily(error);
      },
    }),
    defaultOptions: {
      queries: {
        // PERF-N-008: fresh for 60 s unless a query says otherwise. What no screen uses stays too,
        // since the device keeps what is here.
        staleTime: 60_000,
        gcTime: Infinity,
        retry: (_failures, error) => error instanceof TryLaterError,
      },
    },
  });
}
