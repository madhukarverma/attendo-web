import type { Metadata } from 'next';
import type { ReactNode } from 'react';

// Private pages are never indexed.
export const metadata: Metadata = { robots: { index: false, follow: false } };

// The app shell (spec 4.3): navigation, sync status and the offline banner arrive in Stages 1
// and 2. Every page under /app is for signed-in, onboarded students.
export default function AppShellLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-dvh">{children}</div>;
}
