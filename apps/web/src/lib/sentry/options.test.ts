import { describe, expect, it } from 'vitest';
import { beforeSend, NO_REPLAY, sentryOptions, TRACES_SAMPLE_RATE } from './options';
import { scrubBreadcrumb, scrubSpan } from './scrub';

const settings = {
  dsn: 'https://public@o1.ingest.us.sentry.io/1',
  release: '0123456789abcdef0123456789abcdef01234567',
  environment: 'preview',
};

describe('OPS-N-001 Sentry configuration', () => {
  it('OPS-N-001 samples 10% of traces, tags the release and environment', () => {
    const options = sentryOptions(settings);
    expect(TRACES_SAMPLE_RATE).toBe(0.1);
    expect(options).toMatchObject({
      dsn: settings.dsn,
      enabled: true,
      release: settings.release,
      environment: 'preview',
      tracesSampleRate: 0.1,
    });
  });

  it('OPS-N-001 keeps session replay off in the browser', () => {
    expect(NO_REPLAY).toEqual({ replaysSessionSampleRate: 0, replaysOnErrorSampleRate: 0 });
  });

  it('OPS-N-001 sends nothing without a DSN, as in local development and CI', () => {
    const options = sentryOptions({ dsn: undefined, release: undefined, environment: undefined });
    expect(options.enabled).toBe(false);
    expect(options).not.toHaveProperty('release');
    expect(options.environment).toBe('development');
  });

  it('SEC-S-024 collects no user details, cookies, headers, bodies, queries or variables', () => {
    expect(sentryOptions(settings).dataCollection).toEqual({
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
      // Source lines around each stack frame: code, not data.
      frameContextLines: 5,
    });
  });

  it('SEC-S-024 runs every event, span and breadcrumb through the scrubber', () => {
    const options = sentryOptions(settings);
    expect(options.beforeSend).toBe(beforeSend);
    expect(options.beforeSendSpan).toBe(scrubSpan);
    expect(options.beforeBreadcrumb).toBe(scrubBreadcrumb);
  });

  it('OPS-N-001 tags an uncaught error SYS-900 and keeps a code reportError set', () => {
    expect(beforeSend({ type: undefined, message: 'x' }).tags).toEqual({ code: 'SYS-900' });
    expect(beforeSend({ type: undefined, tags: { code: 'SYS-503', a: 'b' } }).tags).toEqual({
      code: 'SYS-503',
      a: 'b',
    });
  });

  it('SEC-S-024 beforeSend scrubs too', () => {
    const event = beforeSend({ type: undefined, message: 'for a@b.co', user: { email: 'a@b.co' } });
    expect(event.message).toBe('for [email]');
    expect(event.user).toEqual({});
  });
});
