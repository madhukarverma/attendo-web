import { expect, test } from '@playwright/test';
import { watchConsole } from './page-checks';
import { signedInPages } from './routes';
import { standInTurnstile } from './turnstile';

// SEC-S-028, SEC-S-017, SEC-S-026 and the 4.3 proxy redirects, on `next start`.

function cspOf(headers: Record<string, string>): string {
  return headers['content-security-policy'] ?? '';
}

function nonceOf(csp: string): string | undefined {
  return /'nonce-([^']+)'/u.exec(csp)?.[1];
}

test.describe('security headers and the proxy', { tag: '@smoke' }, () => {
  test('SEC-S-028 a static page gets the static policy and every other header', async ({
    request,
  }) => {
    const response = await request.get('/');
    const headers = response.headers();
    const csp = cspOf(headers);
    expect(csp).toContain("script-src 'self' 'unsafe-inline'");
    expect(nonceOf(csp)).toBeUndefined();
    expect(csp).toContain("frame-ancestors 'none'");
    expect(headers['strict-transport-security']).toBe(
      'max-age=63072000; includeSubDomains; preload',
    );
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['permissions-policy']).toBe('camera=(), microphone=(), geolocation=()');
    expect(headers['cross-origin-opener-policy']).toBe('same-origin');
    expect(headers['x-powered-by']).toBeUndefined();
  });

  test('SEC-S-028 a dynamic page gets a new nonce on every request, on every script', async ({
    request,
  }) => {
    const first = await request.get('/sign-in');
    const second = await request.get('/sign-in');
    const nonce = nonceOf(cspOf(first.headers()));
    expect(nonce).toBeTruthy();
    expect(cspOf(first.headers())).toContain("'strict-dynamic'");
    const scriptSrc = /script-src ([^;]+)/u.exec(cspOf(first.headers()))?.[1]?.split(' ') ?? [];
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(nonceOf(cspOf(second.headers()))).not.toBe(nonce);

    const html = await first.text();
    const scripts = html.match(/<script\b[^>]*>/gu) ?? [];
    expect(scripts.length).toBeGreaterThan(0);
    for (const tag of scripts) expect(tag).toContain(`nonce="${String(nonce)}"`);
  });

  test('SEC-S-028 the nonce policy lets the page run with no violations', async ({ page }) => {
    const problems = watchConsole(page);
    await page.goto('/sign-in');
    await expect(page.locator('h1')).toHaveCount(1);
    expect(problems).toEqual([]);
  });

  test('PERF-N-015 Turnstile loads only on sign-up and reset, and runs under the nonce policy', async ({
    page,
  }) => {
    await standInTurnstile(page);
    const problems = watchConsole(page);
    const loads: string[] = [];
    page.on('request', (request) => {
      if (request.url().startsWith('https://challenges.cloudflare.com/')) loads.push(request.url());
    });
    await page.goto('/sign-in');
    await expect(page.locator('h1')).toHaveCount(1);
    expect(loads).toEqual([]);
    await page.goto('/sign-up');
    await expect(page.getByText('Security check stand-in')).toBeVisible();
    expect(loads).toHaveLength(1);
    expect(problems).toEqual([]);
  });

  test('4.3 /app sends a signed-out visitor to /sign-in?next=%2Fapp', async ({ request }) => {
    const response = await request.get('/app', { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers()['location']).toBe('/sign-in?next=%2Fapp');
  });

  for (const path of signedInPages) {
    test(`4.3 ${path} sends a signed-out visitor to sign in`, async ({ request }) => {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status()).toBe(307);
      expect(response.headers()['location']).toBe(`/sign-in?next=${encodeURIComponent(path)}`);
    });
  }

  test('SEC-S-028 a private path that ends like a file still goes through the proxy', async ({
    request,
  }) => {
    for (const path of ['/app/classes/photo.png', '/console/x.svg']) {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status()).toBe(307);
      expect(response.headers()['location']).toBe(`/sign-in?next=${encodeURIComponent(path)}`);
    }
  });

  test('4.3 the query survives the trip to sign-in', async ({ page }) => {
    await page.goto('/app/groups/join?code=AB12CD');
    await expect(page).toHaveURL('/sign-in?next=%2Fapp%2Fgroups%2Fjoin%3Fcode%3DAB12CD');
  });

  test('SEC-S-017 no page or preflight lets another site read it', async ({ request }) => {
    // Every route names the site's own origin, the one its canonical links use (next.config.ts):
    // on Vercel that replaces the `*` its CDN gives pre-rendered pages and files.
    const home = await (await request.get('/')).text();
    const site = new URL(/<link rel="canonical" href="([^"]+)"/u.exec(home)?.[1] ?? '').origin;
    const origin = { Origin: 'https://evil.example' };
    const paths = ['/', '/sign-in', '/no-such-page', '/favicon.ico', '/api/health', '/api/nothing'];
    for (const path of paths) {
      const response = await request.get(path, { headers: origin, maxRedirects: 0 });
      expect(response.headers()['access-control-allow-origin']).toBe(site);
      expect(response.headers()['access-control-allow-credentials']).toBeUndefined();
    }
    const preflight = await request.fetch('/', {
      method: 'OPTIONS',
      headers: { ...origin, 'Access-Control-Request-Method': 'POST' },
    });
    expect(preflight.headers()['access-control-allow-origin']).toBe(site);
    // The calendar feed, the spec's one exception, is left to answer any origin itself (Stage 3).
    const feed = await request.get('/api/ical/x.ics', { headers: origin });
    expect(feed.headers()['access-control-allow-origin']).toBeUndefined();
  });

  test('SEC-S-026 PUB-N-011 no browser source maps are served', async ({ request }) => {
    const html = await (await request.get('/')).text();
    const chunk = /src="(\/_next\/static\/[^"]+\.js)"/u.exec(html)?.[1];
    expect(chunk).toBeTruthy();
    const script = await (await request.get(String(chunk))).text();
    expect(script).not.toContain('sourceMappingURL=');
    expect((await request.get(`${String(chunk)}.map`)).status()).toBe(404);
  });
});
