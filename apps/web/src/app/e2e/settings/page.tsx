import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { AccountScreen, AppearanceScreen, SettingsScreen } from '../../../features/settings';
import { inE2eRun } from '../../../lib/e2e';
import { PrepaintScript } from '../../../lib/appearance/prepaint-script';
import { AppFrame } from '../../app/_components/app-shell';
import { shellCopy } from '../../app/_components/shell-copy-server';
import { E2E_USER } from '../shell/e2e-user';

// The settings screens for Playwright (Stage 1 TG12's proof: theme and motion kept over a reload,
// reduced motion, sign-out's warning), as /e2e/shell does for the shell: the real pages need a
// signed-in user, and the smoke job has no Supabase. A 404 everywhere but the Playwright server
// (lib/e2e.ts). `?section=appearance|account`, else the settings list. Saves land in the device
// database of a made-up user; pushes find no server.

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function SettingsHarness({ searchParams }: PageProps<'/e2e/settings'>) {
  await connection();
  if (!inE2eRun()) notFound();
  const { section } = await searchParams;
  const screen =
    section === 'appearance' ? (
      <AppearanceScreen />
    ) : section === 'account' ? (
      <AccountScreen />
    ) : (
      <SettingsScreen />
    );
  const pathname =
    section === 'appearance' || section === 'account'
      ? `/app/settings/${section}`
      : '/app/settings';
  return (
    <>
      <PrepaintScript />
      <AppFrame userId={E2E_USER} copy={await shellCopy()} pathname={pathname}>
        {screen}
      </AppFrame>
    </>
  );
}
