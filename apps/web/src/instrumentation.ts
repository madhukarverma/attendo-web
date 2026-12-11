import { captureRequestError } from '@sentry/nextjs';

// Runs once when a server instance starts (Next.js instrumentation). SEC-S-002: a missing or
// malformed variable stops the server here, with the variable's name, instead of failing later.
// OPS-N-001: then Sentry starts, and Next.js hands it every uncaught error from a page, layout,
// route handler or the proxy (onRequestError), scrubbed like every event (lib/sentry/scrub.ts).
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./lib/env');
    await import('./lib/public-env');
    const { initServerSentry } = await import('./lib/sentry/server');
    initServerSentry();
  }
}

export const onRequestError = captureRequestError;
