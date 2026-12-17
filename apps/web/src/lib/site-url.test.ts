import { describe, expect, it, vi } from 'vitest';
import { siteUrlFrom } from './site-origin';
import { siteHref } from './site-url';

// The site address reads the public environment, which needs Supabase's two public values.
vi.hoisted(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'ci-placeholder-anon-key-not-a-secret');
});

describe('PUB-N-005 the site address', () => {
  it('PUB-N-005 is NEXT_PUBLIC_SITE_URL first, then Vercel production, then local', () => {
    expect(
      siteUrlFrom({
        NEXT_PUBLIC_SITE_URL: ' https://attendo.example/some/path ',
        VERCEL_PROJECT_PRODUCTION_URL: 'attendo-web.vercel.app',
      }).toString(),
    ).toBe('https://attendo.example/');
    expect(
      siteUrlFrom({ VERCEL_PROJECT_PRODUCTION_URL: 'attendo-web.vercel.app' }).toString(),
    ).toBe('https://attendo-web.vercel.app/');
    expect(siteUrlFrom({ NEXT_PUBLIC_SITE_URL: '' }).toString()).toBe('http://localhost:3000/');
  });

  it('PUB-N-005 builds absolute addresses on it', () => {
    expect(siteHref('/help')).toBe('http://localhost:3000/help');
  });
});
