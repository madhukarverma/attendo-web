import { connection } from 'next/server';
import type { ReactNode } from 'react';

// Auth screens, /welcome and /onboarding render per request (spec 4.3: dynamic), so the proxy's
// nonce reaches every script (SEC-S-028).
export default async function AuthLayout({ children }: { children: ReactNode }) {
  await connection();
  return children;
}
