import { expect, type Page } from '@playwright/test';
import { stringToBase64URL } from '@supabase/ssr';
import { E2E_USER } from '../src/app/e2e/settings/e2e-user';

// The made-up student of /e2e/settings, whom no server knows.

/** Their device database (packages/sync's databaseName). */
export const MADE_UP_DATABASE = `attendo-sync-${E2E_USER}`;

/**
 * Gives the browser their session: the cookie that makes the page theirs (spec 4.4.9,
 * src/lib/sync/own-session.ts). No server takes its token, so whatever they change stays queued on
 * the device.
 */
export async function holdMadeUpSession(page: Page): Promise<void> {
  const claims = stringToBase64URL(JSON.stringify({ sub: E2E_USER }));
  const session = {
    access_token: `made-up.${claims}.made-up`,
    refresh_token: 'made-up',
    token_type: 'bearer',
    // Never due for a refresh.
    expires_at: 4_102_444_800,
    user: { id: E2E_USER },
  };
  const project = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').hostname.split('.')[0] ?? '';
  await page.context().addCookies([
    {
      name: `sb-${project}-auth-token`,
      value: `base64-${stringToBase64URL(JSON.stringify(session))}`,
      domain: 'localhost',
      path: '/',
    },
  ]);
}

/** Ends that session while the page is open, once the page has seen it: its sync has started. */
export async function endMadeUpSession(page: Page): Promise<void> {
  await expect(page.getByRole('status', { name: 'Sync status' })).not.toBeEmpty();
  await page.context().clearCookies();
}
