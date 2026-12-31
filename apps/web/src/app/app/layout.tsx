import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { PrepaintScript } from '../../lib/appearance/prepaint-script';
import { createSupabaseServerClient } from '../../lib/supabase/server';
import { AppShell } from './_components/app-shell';
import { shellCopy } from './_components/shell-copy-server';

// Private pages are never indexed.
export const metadata: Metadata = { robots: { index: false, follow: false } };

// The app shell (spec 4.3, Stage 1 TG10) around every page under /app, which is for signed-in,
// onboarded students: the proxy sends anyone else away first. It renders per request, so the
// proxy's nonce reaches every script (SEC-S-028), the pre-paint script first. The user's id picks
// their device database.
export default async function AppShellLayout({ children }: { children: ReactNode }) {
  await connection();
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;
  // The proxy already checked; this only covers a session that ended in between.
  if (userId === undefined) redirect('/sign-in?next=%2Fapp');
  return (
    <>
      <PrepaintScript student={userId} />
      <AppShell userId={userId} copy={await shellCopy()}>
        {children}
      </AppShell>
    </>
  );
}
