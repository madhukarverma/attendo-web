import { expect, test } from '@playwright/test';
import { E2E_CRON_SECRET } from './cron-secret';

// OPS-N-003, SEC-S-005, SEC-S-025 and 4.3's route handlers, on `next start`. CI runs no
// database for this job, so /api/health reports it down; with a local Supabase it reports ok.

test.describe('route handlers', { tag: '@smoke' }, () => {
  test('OPS-N-003 /api/health answers status, version, db and time, never cached', async ({
    request,
  }) => {
    const response = await request.get('/api/health');
    const body = (await response.json()) as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(['db', 'status', 'time', 'version']);
    expect(body.db === 'ok' ? 200 : 503).toBe(response.status());
    expect(body.status).toBe(body.db === 'ok' ? 'ok' : 'degraded');
    expect(Date.parse(String(body.time))).not.toBeNaN();
    expect(response.headers()['cache-control']).toBe('no-store');
    expect(response.headers()['access-control-allow-origin']).toBeUndefined();
  });

  test('SEC-S-005 an internal job refuses a call without the cron secret', async ({ request }) => {
    for (const job of ['tick', 'daily', 'weekly']) {
      const response = await request.post(`/api/internal/${job}`);
      expect(response.status()).toBe(401);
      expect(await response.text()).toBe('');
    }
  });

  test('SEC-S-005 an internal job refuses a wrong secret and runs with the right one', async ({
    request,
  }) => {
    const wrong = await request.post('/api/internal/tick', {
      headers: { 'x-cron-secret': 'w'.repeat(E2E_CRON_SECRET.length) },
    });
    expect(wrong.status()).toBe(401);
    const right = await request.post('/api/internal/tick', {
      headers: { 'x-cron-secret': E2E_CRON_SECRET },
    });
    expect(right.status()).toBe(200);
    expect(await right.json()).toEqual({ ok: true, job: 'tick', counts: {} });
  });

  test('SEC-S-010 an internal job accepts POST only', async ({ request }) => {
    const response = await request.get('/api/internal/tick', {
      headers: { 'x-cron-secret': E2E_CRON_SECRET },
    });
    expect(response.status()).toBe(405);
  });

  test('4.3 the calendar feed is a 404 with no body until Stage 3', async ({ request }) => {
    const response = await request.get('/api/ical/not-a-token.ics');
    expect(response.status()).toBe(404);
    expect(await response.text()).toBe('');
  });

  test('SEC-S-025 a forced server error answers a bare 500: no message, no stack', async ({
    request,
  }) => {
    const response = await request.get('/api/e2e/error');
    expect(response.status()).toBe(500);
    const body = await response.text();
    expect(body).not.toContain('Forced failure');
    expect(body).not.toMatch(/stack|\bat \S+:\d+|\.ts:\d+|\.js:\d+/);
    expect(body.length).toBeLessThan(200);
  });
});
