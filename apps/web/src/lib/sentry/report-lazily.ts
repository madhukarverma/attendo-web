/**
 * Reports an error a client component caught (OPS-N-001). Sentry's module loads only when there is
 * something to report (PERF-N-003, ADR-0027).
 */
export function reportLazily(error: unknown, code = 'SYS-900'): void {
  void import('./report')
    .then(({ reportError }) => {
      reportError(error, code);
    })
    .catch(() => undefined);
}
