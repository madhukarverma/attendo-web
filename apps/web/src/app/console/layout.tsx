import type { Metadata } from 'next';
import type { ReactNode } from 'react';

// The staff console (spec 8.16): never indexed. Its navigation arrives in Stage 4.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function ConsoleLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-dvh">{children}</div>;
}
