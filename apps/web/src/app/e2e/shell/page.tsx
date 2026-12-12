import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { inE2eRun } from '../../../lib/e2e';
import { AppFrame } from '../../app/_components/app-shell';
import { PRIMARY, SECONDARY, type Destination } from '../../app/_components/shell-copy';
import { shellCopy } from '../../app/_components/shell-copy-server';
import { SoonMain } from '../../app/_components/soon-page';

// The app shell for Playwright (Stage 1 TG10's proof: the keyboard, the current item, both
// breakpoints and axe, in e2e/shell.spec.ts). The real /app pages need a signed-in, onboarded
// user, and the job that runs the smoke set has no Supabase (TG15's journeys bring one). Only the
// Playwright server turns it on (lib/e2e.ts): everywhere else, and always on Vercel, it is a 404,
// like /api/e2e/error. It shows the shell around a placeholder tab, `?tab=<destination>`, and no
// data; its sync engine runs for a made-up user and finds no server.

export const metadata: Metadata = { robots: { index: false, follow: false } };

const E2E_USER = '0194f3a2-7c1e-7d3b-9a4f-2b6c8d0e1f20';
const TABS: readonly Destination[] = [...PRIMARY, ...SECONDARY];

/** The tab named in the address, or Home. */
function tabFrom(value: string | string[] | undefined): Destination {
  return TABS.find((tab) => tab === value) ?? 'home';
}

export default async function ShellHarness({ searchParams }: PageProps<'/e2e/shell'>) {
  await connection();
  if (!inE2eRun()) notFound();
  const tab = tabFrom((await searchParams).tab);
  return (
    <AppFrame
      userId={E2E_USER}
      copy={await shellCopy()}
      pathname={tab === 'home' ? '/app' : `/app/${tab}`}
    >
      <SoonMain page={tab} />
    </AppFrame>
  );
}
