import type { Metadata } from 'next';
import { connection } from 'next/server';
import type { ReactNode } from 'react';

// The staff console (spec 8.16): never indexed. Its navigation arrives in Stage 4. It renders per
// request, so the proxy's nonce reaches every script (SEC-S-028).
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function ConsoleLayout({ children }: { children: ReactNode }) {
  await connection();
  return <div className="min-h-dvh">{children}</div>;
}
