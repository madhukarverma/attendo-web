'use client';
import { createContext, use, useState, useTransition } from 'react';
import { isRedirectError } from '../../../lib/redirect-error';
import type { ShownCode } from './copy';

// Runs a step's save and keeps what the step shows: pending while it runs and while the page
// reloads its data for the next step, then the failure's code, or nothing. A redirect (the
// finish, or a session that ended) rejects with Next.js's redirect error and is left alone; any
// other throw shows SYS-900 and goes to Sentry with that code (spec 0.6). When the action
// answers SYS-900 (a choice the pack no longer has) the page reloads its lists, so the step shows
// what is left; a throw never reloads, since offline that would leave the page for the browser's
// own error screen instead of the ErrorNote (9.12).

export type StepResult = { ok: true } | { ok: false; code: ShownCode };

/** What the flow tells its steps: a reload is under way, and how to start one. */
export interface StepHost {
  refreshing: boolean;
  refresh(): void;
}

export const StepHostContext = createContext<StepHost>({
  refreshing: false,
  refresh: () => undefined,
});

/** The steps' Zod schemas load once a step is on screen, not with the page (PERF-N-003). */
export function loadSchemas() {
  return import('../schemas');
}

/** Steps 1 and 2 start loading their schemas as they appear, so a save doesn't wait. */
export function preloadSchemas(): void {
  loadSchemas().catch(() => undefined);
}

export function reportUnexpected(error: unknown): void {
  void import('../../../lib/sentry/report')
    .then(({ reportError }) => {
      reportError(error, 'SYS-900');
    })
    .catch(() => undefined);
}

export function useStep(onSaved: () => void) {
  const host = use(StepHostContext);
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
        setFailure('SYS-900');
        return;
      }
      if (result.ok) {
        setFailure(null);
        onSaved();
      } else {
        setFailure(result.code);
        if (result.code === 'SYS-900') host.refresh();
      }
    });
  }

  return { pending: pending || host.refreshing, failure, run };
}
