import { isValidElement, type ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// The settings harness exists only for Playwright: a 404 unless its server set ATTENDO_E2E, and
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
vi.mock('../../app/_components/app-shell', () => ({ AppFrame: () => null }));
vi.mock('../../../lib/appearance/prepaint-script', () => ({ PrepaintScript: () => null }));
vi.mock('../../../features/settings', () => ({
  AccountScreen: () => null,
  AppearanceScreen: () => null,
  SectionScreen: () => null,
  SettingsScreen: () => null,
}));
vi.mock('../../../features/academics', () => ({ AcademicsView: () => null }));

async function load(flag: string | undefined, vercelEnv?: string) {
  vi.resetModules();
  vi.stubEnv('VERCEL_ENV', vercelEnv);
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'ci-placeholder-anon-key-not-a-secret');
  vi.stubEnv('ATTENDO_E2E', flag);
  return (await import('./page')).default;
}

function props(section?: string | string[]) {
  return { params: Promise.resolve({}), searchParams: Promise.resolve({ section }) };
}

/** The AppFrame element inside the harness's fragment. */
function frameOf(tree: ReactElement): ReactElement<{ pathname: string; children: ReactElement }> {
  const children = (tree.props as { children: unknown[] }).children;
  const frame = children.find(
    (child): child is ReactElement<{ pathname: string; children: ReactElement }> =>
      isValidElement(child) && typeof (child.props as { pathname?: unknown }).pathname === 'string',
  );
  if (frame === undefined) throw new Error('no AppFrame');
  return frame;
}

describe('SEC-S-026 the settings harness', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('SEC-S-026 is a 404 unless the Playwright server turned it on, and always on Vercel', async () => {
    for (const flag of [undefined, '', 'true', '1']) {
      const Harness = await load(flag);
      await expect(Harness(props())).rejects.toBe(NOT_FOUND);
    }
    for (const vercelEnv of ['production', 'preview', 'development']) {
      const OnVercel = await load('on', vercelEnv);
      await expect(OnVercel(props())).rejects.toBe(NOT_FOUND);
    }
  });

  it('shows the section named in the address, and the list for anything else', async () => {
    const Harness = await load('on');
    const shown = async (section?: string | string[]) => frameOf(await Harness(props(section)));
    expect((await shown('academics')).props.pathname).toBe('/app/settings/academics');
    expect((await shown('appearance')).props.pathname).toBe('/app/settings/appearance');
    expect((await shown('account')).props.pathname).toBe('/app/settings/account');
    for (const other of [undefined, 'profile', '../console', ['account', 'appearance']]) {
      expect((await shown(other)).props.pathname).toBe('/app/settings');
    }
  });
});
