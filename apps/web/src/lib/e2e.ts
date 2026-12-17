import 'server-only';
import { serverEnv } from './env';

// The end-to-end helpers (/api/e2e/error, /e2e/settings) exist only for Playwright. Only its
// server sets ATTENDO_E2E; on Vercel (VERCEL_ENV is set) they stay off even if the flag were set
// by mistake (SEC-S-025).

/** True only in the Playwright server. */
export function inE2eRun(): boolean {
  return serverEnv.ATTENDO_E2E === 'on' && serverEnv.VERCEL_ENV === undefined;
}
