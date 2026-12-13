import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { PrepaintScript } from '../../lib/appearance/prepaint-script';

// Auth screens, /welcome and /onboarding render per request (spec 4.3: dynamic), so the proxy's
// nonce reaches every script (SEC-S-028). The pre-paint script shows a signed-in student's theme
// here too (SET-F-010); after sign-out the device's own applies.
export default async function AuthLayout({ children }: { children: ReactNode }) {
  await connection();
  return (
    <>
      <PrepaintScript />
      {children}
    </>
  );
}
