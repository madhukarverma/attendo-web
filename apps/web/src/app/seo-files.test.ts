import { describe, expect, it, vi } from 'vitest';
import { PUBLIC_PAGES } from '../features/public-site';
import manifest from './manifest';
import robots from './robots';
import sitemap from './sitemap';

// The site address reads the public environment, which needs Supabase's two public values.
vi.hoisted(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'ci-placeholder-anon-key-not-a-secret');
});

describe('PUB-N-006 PUB-N-008 robots.txt, sitemap.xml and the manifest', () => {
  it('PUB-N-006 the sitemap lists the public pages only, as absolute addresses', () => {
    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toEqual(PUBLIC_PAGES.map((page) => `http://localhost:3000${page.path}`));
  });

  it('PUB-N-006 robots.txt keeps crawlers, AI crawlers named, out of the app, console and API', () => {
    const { rules, sitemap: map } = robots();
    expect(map).toBe('http://localhost:3000/sitemap.xml');
    const list = Array.isArray(rules) ? rules : [rules];
    expect(list.map((rule) => rule.userAgent)).toEqual([
      '*',
      ['GPTBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended'],
    ]);
    for (const rule of list) {
      expect(rule.allow).toBe('/');
      expect(rule.disallow).toEqual(expect.arrayContaining(['/app', '/console', '/api']));
    }
  });

  it('PUB-N-008 the manifest has the name, the 192, 512 and maskable icons and theme colours', () => {
    const app = manifest();
    expect(app).toMatchObject({ name: 'Attendo', display: 'standalone', start_url: '/app' });
    expect(app.theme_color).toMatch(/^#[0-9a-f]{6}$/u);
    expect(app.icons?.map((icon) => `${icon.sizes ?? ''} ${icon.purpose ?? ''}`)).toEqual([
      '192x192 any',
      '512x512 any',
      '512x512 maskable',
    ]);
  });
});
