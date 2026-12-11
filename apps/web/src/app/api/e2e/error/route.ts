import 'server-only';
import { serverEnv } from '../../../../lib/env';
import { NO_STORE } from '../../../../lib/errors';

// SEC-S-025's end-to-end check: a route that throws, so Playwright can prove an uncaught server
// error reaches the client as a bare 500 (no message, no stack) and goes to Sentry through
// onRequestError. Only the Playwright server sets ATTENDO_E2E; everywhere else this is a 404, so
// nobody can spend the Sentry quota (5,000 errors a month) by calling it. On Vercel (VERCEL_ENV is
// set) it stays a 404 even if the flag were set by mistake.
export const dynamic = 'force-dynamic';

export function GET(): Response {
  if (serverEnv.ATTENDO_E2E !== 'on' || serverEnv.VERCEL_ENV !== undefined) {
    return new Response(null, { status: 404, headers: NO_STORE });
  }
  throw new Error('Forced failure for the SEC-S-025 end-to-end check');
}
