'use client';
import { useEffect, useState, useTransition } from 'react';
import { isRedirectError } from '../../../lib/redirect-error';
import { reportLazily } from '../../../lib/sentry/report-lazily';
import type { ShownCode, ShownFailure } from '../components/copy';
import type { AuthResult } from '../server/result';

// Runs a form's submit task (check the input with its schema, then call the server action) and
// keeps what the form shows: pending while it runs, then the failure (a section 17 code), or
// nothing. A success with a destination doesn't come back as a result: the action redirects,
// Next.js navigates, and the call rejects with its redirect error, which is left alone. Any
// other throw (the network dropped, the server failed before answering) shows SYS-900 and goes
// to Sentry with that code (spec 0.6), through the scrubber like every event.

export { isRedirectError };

/**
 * The schemas load after the page, not with it: Zod's core is about 22 KB, more than the sign-in
 * pages' share of the 150 KB public budget (PERF-N-003). The hook starts the fetch once the form
 * is on screen; submit waits for it (and retries it if that fetch failed).
 */
export function loadSchemas() {
  return import('../schemas');
}

function preloadSchemas(): void {
  loadSchemas().catch(() => undefined);
}

/** `arrivedWith` is a code to show from the start, which /auth/callback sent. */
export function useAuthSubmit(arrivedWith?: ShownCode) {
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<ShownFailure | null>(
    arrivedWith ? { code: arrivedWith } : null,
  );
  useEffect(preloadSchemas, []);

  function run(task: () => Promise<AuthResult>) {
    startTransition(async () => {
      let result: AuthResult;
      try {
        result = await task();
      } catch (error) {
        if (isRedirectError(error)) return;
        reportLazily(error);
        result = { ok: false, code: 'SYS-900' };
      }
      setFailure(result.ok ? null : result);
    });
  }

  return { pending, failure, setFailure, run };
}
