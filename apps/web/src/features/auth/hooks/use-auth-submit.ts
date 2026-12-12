'use client';
import { useEffect, useState, useTransition } from 'react';
import type { AuthFailure, AuthResult } from '../server/result';

// Runs a form's submit task (check the input with its schema, then call the server action) and
// keeps what the form shows: pending while it runs, then the failure (a section 17 code), or
// nothing. A success with a destination doesn't come back as a result: the action redirects,
// Next.js navigates, and the call rejects with its redirect error, which is left alone. Any
// other throw (the network dropped, the server failed before answering) shows SYS-900 and goes
// to Sentry with that code (spec 0.6), through the scrubber like every event.

/** Next.js marks its redirect errors with a digest that starts with NEXT_REDIRECT. */
export function isRedirectError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('digest' in error)) return false;
  return typeof error.digest === 'string' && error.digest.startsWith('NEXT_REDIRECT');
}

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

/** Sentry's module loads only when there is something to report (PERF-N-003, ADR-0027). */
function reportUnexpected(error: unknown): Promise<void> {
  return import('../../../lib/sentry/report')
    .then(({ reportError }) => {
      reportError(error, 'SYS-900');
    })
    .catch(() => undefined);
}

export function useAuthSubmit() {
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<AuthFailure | null>(null);
  useEffect(preloadSchemas, []);

  function run(task: () => Promise<AuthResult>) {
    startTransition(async () => {
      let result: AuthResult;
      try {
        result = await task();
      } catch (error) {
        if (isRedirectError(error)) return;
        void reportUnexpected(error);
        result = { ok: false, code: 'SYS-900' };
      }
      setFailure(result.ok ? null : result);
    });
  }

  return { pending, failure, setFailure, run };
}
