'use client';
import { useState, useTransition } from 'react';
import { isRedirectError } from '../../../lib/redirect-error';
import type { ShownCode } from './copy';

// Runs a step's save and keeps what the step shows: pending while it runs (and while the page
// reloads its data for the next step), then the failure's code, or nothing. A redirect (the
// finish, or a session that ended) rejects with Next.js's redirect error and is left alone; any
// other throw shows SYS-900 and goes to Sentry with that code (spec 0.6).

export type StepResult = { ok: true } | { ok: false; code: ShownCode };

function reportUnexpected(error: unknown): void {
  void import('../../../lib/sentry/report')
    .then(({ reportError }) => {
      reportError(error, 'SYS-900');
    })
    .catch(() => undefined);
}

export function useStep(onSaved: () => void) {
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<ShownCode | null>(null);

  function run(task: () => Promise<StepResult>) {
    startTransition(async () => {
      let result: StepResult;
      try {
        result = await task();
      } catch (error) {
        if (isRedirectError(error)) return;
        reportUnexpected(error);
        result = { ok: false, code: 'SYS-900' };
      }
      if (result.ok) {
        setFailure(null);
        onSaved();
      } else {
        setFailure(result.code);
      }
    });
  }

  return { pending, failure, run };
}
