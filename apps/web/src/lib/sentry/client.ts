import {
  BrowserClient,
  dedupeIntegration,
  defaultStackParser,
  getCurrentScope,
  globalHandlersIntegration,
  linkedErrorsIntegration,
  makeFetchTransport,
} from '@sentry/nextjs';
import { browserEnv } from '../browser-env';
import { NO_REPLAY, sentryOptions } from './options';

// OPS-N-001: browser errors. SentryLoader loads this once the page is idle, in a chunk of its own,
// so it never counts as first-load JavaScript (PERF-N-003, ADR-0027). A bare client with only the
// integrations errors need (uncaught errors and rejections, causes, duplicates) instead of
// Sentry.init, whose defaults (browser tracing, React and router instrumentation) weigh 114 KB
// gzipped; this is far smaller. Browser traces are left out; the server samples 10% of its own.
export function initBrowserSentry(): void {
  const options = sentryOptions({
    dsn: browserEnv.sentryDsn,
    release: browserEnv.commitSha,
    environment: browserEnv.vercelEnv,
  });
  if (!options.enabled) return;
  const client = new BrowserClient({
    ...options,
    ...NO_REPLAY,
    tracesSampleRate: 0,
    transport: makeFetchTransport,
    stackParser: defaultStackParser,
    integrations: [globalHandlersIntegration(), linkedErrorsIntegration(), dedupeIntegration()],
  });
  getCurrentScope().setClient(client);
  client.init();
}
