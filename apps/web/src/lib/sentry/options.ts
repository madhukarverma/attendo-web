// OPS-N-001 and SEC-S-024: the Sentry settings the browser and the server share. Errors from
// both, tagged with the release (the commit) and the error code; traces sampled at 10% to stay
// inside the free quota; no session replay; nothing personal collected, and every event scrubbed
// on its way out (scrub.ts).
import type { BrowserOptions, ErrorEvent } from '@sentry/nextjs';
import { scrubBreadcrumb, scrubEvent, scrubSpan } from './scrub';

export const TRACES_SAMPLE_RATE = 0.1;

type DataCollection = NonNullable<BrowserOptions['dataCollection']>;

/**
 * beforeSend: every error carries an error code as its `code` tag (OPS-N-001). reportError sets
 * the known one; an uncaught error is an unknown one, SYS-900 (spec 17). Then the scrubber.
 */
export function beforeSend(event: ErrorEvent): ErrorEvent {
  const tagged =
    event.tags?.code === undefined ? { ...event, tags: { ...event.tags, code: 'SYS-900' } } : event;
  return scrubEvent(tagged);
}

export interface SentrySettings {
  /** NEXT_PUBLIC_SENTRY_DSN. Without it nothing is sent (local development, CI). */
  dsn: string | undefined;
  /** The commit SHA Vercel builds, so each event names its release. */
  release: string | undefined;
  /** production, preview or development (Vercel's VERCEL_ENV). */
  environment: string | undefined;
}

/** Every DataCollection field, each off, so a new SDK default can't switch one on unnoticed. */
const NO_DATA_COLLECTION = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
  frameContextLines: 5,
} satisfies Required<DataCollection>;

/** The options both Sentry.init calls start from. */
export function sentryOptions({ dsn, release, environment }: SentrySettings) {
  return {
    dsn,
    enabled: dsn !== undefined,
    ...(release === undefined ? {} : { release }),
    environment: environment ?? 'development',
    tracesSampleRate: TRACES_SAMPLE_RATE,
    // SEC-S-024: the SDK collects none of these; scrubEvent removes them again if anything adds them.
    dataCollection: NO_DATA_COLLECTION,
    beforeSend,
    beforeSendSpan: scrubSpan,
    beforeBreadcrumb: scrubBreadcrumb,
  } satisfies BrowserOptions;
}

/** Browser only: session replay stays off (OPS-N-001, privacy). */
export const NO_REPLAY = { replaysSessionSampleRate: 0, replaysOnErrorSampleRate: 0 } as const;
