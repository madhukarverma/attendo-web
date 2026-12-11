import * as Sentry from '@sentry/nextjs';

/**
 * Sends a caught error to Sentry with its error code as the `code` tag (OPS-N-001), through the
 * scrubber like every event. Does nothing while Sentry is off (no DSN).
 */
export function reportError(error: unknown, code: string): void {
  Sentry.withScope((scope) => {
    scope.setTag('code', code);
    Sentry.captureException(error);
  });
}
