import { afterEach, describe, expect, it, vi } from 'vitest';

const supabase = { NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321' };

async function load(flag: string | undefined, vercelEnv?: string) {
  vi.resetModules();
  vi.stubEnv('VERCEL_ENV', vercelEnv);
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', supabase.NEXT_PUBLIC_SUPABASE_URL);
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'ci-placeholder-anon-key-not-a-secret');
  vi.stubEnv('ATTENDO_E2E', flag);
  return import('./route');
}

describe('SEC-S-025 the forced-error route', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('SEC-S-025 is a 404 with no body unless the Playwright server turned it on', async () => {
    for (const flag of [undefined, '', 'true', '1']) {
      const { GET } = await load(flag);
      const response = GET();
      expect(response.status).toBe(404);
      expect(await response.text()).toBe('');
    }
  });

  it('SEC-S-025 stays a 404 on Vercel even with the flag on', async () => {
    for (const vercelEnv of ['production', 'preview', 'development']) {
      const { GET } = await load('on', vercelEnv);
      expect(GET().status).toBe(404);
    }
  });

  it('SEC-S-025 throws when ATTENDO_E2E is on, for Next.js to answer and report', async () => {
    const { GET } = await load('on');
    expect(() => GET()).toThrow('Forced failure');
  });
});
