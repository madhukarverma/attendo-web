import { afterEach, describe, expect, it, vi } from 'vitest';

// The shell harness exists only for Playwright: a 404 unless its server set ATTENDO_E2E, and
// always a 404 on Vercel: no debug route in production (SEC-S-026), as /api/e2e/error.

const NOT_FOUND = new Error('NEXT_NOT_FOUND');
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw NOT_FOUND;
  },
}));
vi.mock('next/server', () => ({ connection: () => Promise.resolve() }));
vi.mock('../../app/_components/shell-copy-server', () => ({
  shellCopy: () => Promise.resolve({ navLabel: 'Main' }),
}));
vi.mock('../../app/_components/soon-page', () => ({ SoonMain: () => null }));
vi.mock('../../app/_components/app-shell', () => ({ AppFrame: () => null }));

async function load(flag: string | undefined, vercelEnv?: string) {
  vi.resetModules();
  vi.stubEnv('VERCEL_ENV', vercelEnv);
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'ci-placeholder-anon-key-not-a-secret');
  vi.stubEnv('ATTENDO_E2E', flag);
  return (await import('./page')).default;
}

function props(tab?: string | string[]) {
  return { params: Promise.resolve({}), searchParams: Promise.resolve({ tab }) };
}

describe('SEC-S-026 the app shell harness', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('SEC-S-026 is a 404 unless the Playwright server turned it on', async () => {
    for (const flag of [undefined, '', 'true', '1']) {
      const ShellHarness = await load(flag);
      await expect(ShellHarness(props())).rejects.toBe(NOT_FOUND);
    }
  });

  it('SEC-S-026 stays a 404 on Vercel even with the flag on', async () => {
    for (const vercelEnv of ['production', 'preview', 'development']) {
      const ShellHarness = await load('on', vercelEnv);
      await expect(ShellHarness(props())).rejects.toBe(NOT_FOUND);
    }
  });

  it('4.3 shows the tab named in the address, and Home for anything else', async () => {
    const ShellHarness = await load('on');
    const pathOf = async (tab?: string | string[]) =>
      ((await ShellHarness(props(tab))).props as { pathname: string }).pathname;
    expect(await pathOf('settings')).toBe('/app/settings');
    expect(await pathOf('classes')).toBe('/app/classes');
    expect(await pathOf()).toBe('/app');
    expect(await pathOf('../console')).toBe('/app');
    expect(await pathOf(['settings', 'friends'])).toBe('/app');
  });
});
