import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { layoutShift } from './page-checks';
import { openWithoutScripts } from './slow-network';

// Journey 15 (14.2, @smoke): the public pages' titles, descriptions, canonical links, share
// images and JSON-LD (PUB-N-001 to PUB-N-005), real HTML in the page source (PUB-N-009), the help
// page's search box and error-code pages (PUB-F-002), and the crawler files (PUB-N-006 to
// PUB-N-008). The 404 and console checks are in smoke.spec.ts. All read-only, so the Release
// workflow runs them against production too (@production, 15.7 step 7).

/** The app's version: each version PR adds it to CHANGELOG.md, which /changelog shows. */
const VERSION = (
  JSON.parse(readFileSync(path.join(import.meta.dirname, '..', 'package.json'), 'utf8')) as {
    version: string;
  }
).version;

const PAGES = [
  { path: '/', title: 'Attendo · Attendance tracker for students', og: 'home' },
  { path: '/about', title: 'About Attendo · Attendo', og: 'about' },
  { path: '/help', title: 'Help · Attendo', og: 'help' },
  { path: '/privacy', title: 'Privacy policy · Attendo', og: 'privacy' },
  { path: '/terms', title: 'Terms of use · Attendo', og: 'terms' },
  { path: '/changelog', title: "What's new · Attendo", og: 'changelog' },
] as const;

test.describe('14.2-15 public pages for search engines', { tag: ['@smoke', '@production'] }, () => {
  for (const { path, title, og } of PAGES) {
    test(`PUB-N-001 PUB-N-002 PUB-N-003 PUB-N-005 ${path} has its title, description, image and canonical`, async ({
      page,
      request,
    }) => {
      await page.goto(path);
      await expect(page).toHaveTitle(title);
      const description = await page.locator('meta[name="description"]').getAttribute('content');
      expect(description?.length ?? 0).toBeGreaterThanOrEqual(120);
      expect(description?.length ?? 0).toBeLessThanOrEqual(160);
      const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
      expect(new URL(canonical ?? 'about:blank').pathname).toBe(path);
      const image = await page.locator('meta[property="og:image"]').getAttribute('content');
      expect(new URL(image ?? 'about:blank').pathname).toBe(`/og/${og}.png`);
      await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute(
        'content',
        '1200',
      );
      await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
        'content',
        'summary_large_image',
      );
      const png = await request.get(`/og/${og}.png`);
      expect(png.status()).toBe(200);
      expect(png.headers()['content-type']).toBe('image/png');
    });
  }

  test('PUB-N-004 the home page has WebSite, Organization and a free SoftwareApplication', async ({
    page,
  }) => {
    await page.goto('/');
    const text = await page.locator('script[type="application/ld+json"]').textContent();
    const data = JSON.parse(text ?? '{}') as { '@graph': { '@type': string; offers?: unknown }[] };
    expect(data['@graph'].map((node) => node['@type'])).toEqual([
      'WebSite',
      'Organization',
      'SoftwareApplication',
    ]);
    expect(data['@graph'][2]?.offers).toEqual({
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'INR',
    });
  });

  test('PUB-F-001 PUB-N-009 the page source holds the real landing page, not an empty shell', async ({
    request,
  }) => {
    const html = await (await request.get('/')).text();
    expect(html).toContain('Know exactly how many classes you can miss.</h1>');
    expect(html).toContain('How it works</h2>');
    expect(html).toContain('<html lang="en-IN"');
  });

  test('PUB-F-001 PUB-N-010 PERF-N-001 PERF-N-006 the landing page shows the app in the theme of the device', async ({
    page,
  }) => {
    await page.goto('/');
    // By their alternative text: a picture without one has no role.
    const pictures = page.getByRole('main').getByRole('img', { name: /\w/u });
    await expect(pictures).toHaveCount(6);
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      for (const picture of await pictures.all()) {
        await picture.scrollIntoViewIfNeeded();
        await expect(async () => {
          const { file, size, said, before } = await picture.evaluate((one: HTMLImageElement) => ({
            file: one.currentSrc,
            size: [one.naturalWidth, one.naturalHeight],
            said: [one.getAttribute('width'), one.getAttribute('height')],
            before: getComputedStyle(one).backgroundImage,
          }));
          expect(file).toContain(`-${colorScheme}.`);
          expect(size).toEqual(said.map(Number));
          // The blurred copy, which is there until the picture is.
          expect(before).toMatch(/^url\("data:image\/webp;base64,/u);
        }).toPass();
      }
    }
    // Every picture has its place before it has loaded, so nothing moved on the way down.
    expect(await layoutShift(page)).toBeLessThanOrEqual(0.05);
    // Only the first is fetched before it is near.
    expect(
      await pictures.evaluateAll((all: HTMLImageElement[]) => all.map(({ loading }) => loading)),
    ).toEqual(['eager', 'lazy', 'lazy', 'lazy', 'lazy', 'lazy']);
  });

  test('PUB-F-002 PUB-N-009 the help page source holds the questions, not an empty shell', async ({
    request,
  }) => {
    const html = await (await request.get('/help')).text();
    expect(html).toContain('How do I delete my account?</h3>');
  });

  test('PUB-F-002 PUB-N-009 the privacy and terms pages carry their text in the page source', async ({
    request,
  }) => {
    const privacy = await (await request.get('/privacy')).text();
    expect(privacy).toContain('id="cookies-and-storage-on-your-device"');
    expect(privacy).toContain('Last updated');
    const terms = await (await request.get('/terms')).text();
    expect(terms).toContain('id="who-can-use-it"');
    expect(terms).toContain('href="/privacy"');
  });

  test('PUB-F-002 PUB-N-004 the help page searches its questions and carries a FAQPage', async ({
    page,
  }) => {
    await page.goto('/help');
    const questions = page.getByRole('heading', { level: 3 });
    expect(await questions.count()).toBeGreaterThanOrEqual(12);
    const text = await page.locator('script[type="application/ld+json"]').textContent();
    const data = JSON.parse(text ?? '{}') as { '@type': string; mainEntity: unknown[] };
    expect(data['@type']).toBe('FAQPage');
    expect(data.mainEntity).toHaveLength(await questions.count());
    await page.getByRole('searchbox', { name: 'Search help' }).fill('delete account');
    await expect(questions).toHaveText(['How do I delete my account?']);
    await expect(page.getByRole('status')).toHaveText('1 answer matches');
    await page.getByRole('link', { name: 'AUTH-101' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Error AUTH-101');
    await expect(page.getByText('Email or password is wrong.')).toBeVisible();
    await expect(page.getByRole('heading', { level: 2 })).toHaveText([
      'What happened',
      'What to do',
    ]);
  });

  test('PUB-F-002 the help search uses what was typed before the scripts load', async ({
    page,
  }) => {
    const letScriptsGo = await openWithoutScripts(page, '/help');
    await page.getByRole('searchbox', { name: 'Search help' }).fill('delete account');
    letScriptsGo();
    await expect(page.getByRole('status')).toHaveText('1 answer matches');
  });

  test('PUB-F-002 PUB-N-009 the changelog carries its releases in the page source', async ({
    request,
  }) => {
    const html = await (await request.get('/changelog')).text();
    // Built from apps/web/CHANGELOG.md: this version's release, or the note before the first.
    expect(html).toContain(
      VERSION === '0.0.0' ? 'The first release is on its way' : `Version ${VERSION}</h2>`,
    );
  });

  test('PUB-F-002 an error code that is not in use is a 404, and /offline stays out of search', async ({
    page,
    request,
  }) => {
    expect((await request.get('/help/errors/ATT-999')).status()).toBe(404);
    await page.goto('/offline');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/u);
  });

  test('PUB-N-006 PUB-N-007 PUB-N-008 robots.txt, sitemap.xml, llms.txt, the manifest and icons', async ({
    request,
  }) => {
    const robots = await (await request.get('/robots.txt')).text();
    expect(robots).toContain('Disallow: /app/');
    expect(robots).toContain('User-Agent: ClaudeBot');
    expect(robots).toMatch(/Sitemap: .+\/sitemap\.xml/u);
    const sitemap = await (await request.get('/sitemap.xml')).text();
    for (const { path } of PAGES)
      expect(sitemap).toMatch(new RegExp(`<loc>[^<]*${path}</loc>`, 'u'));
    expect(sitemap).not.toContain('/app');
    const llms = await request.get('/llms.txt');
    expect(llms.headers()['content-type']).toContain('text/plain');
    expect(await llms.text()).toMatch(/^# Attendo\n/u);
    const full = await request.get('/llms-full.txt');
    expect(full.headers()['content-type']).toContain('text/plain');
    expect(await full.text()).toContain('\n## Help\n');
    const manifest = (await (await request.get('/manifest.webmanifest')).json()) as {
      icons: { src: string }[];
    };
    for (const icon of manifest.icons) expect((await request.get(icon.src)).status()).toBe(200);
    for (const file of ['/favicon.ico', '/icon.svg', '/apple-icon.png']) {
      expect((await request.get(file)).status(), file).toBe(200);
    }
  });
});
