'use client';
import { MotionRoot } from '@attendo/ui/components/motion-root';
import { Navigation, type NavLinkProps } from '@attendo/ui/components/navigation';
import type { Route } from 'next';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { SignOutProvider } from '../../../features/settings';
import { applyAppearance } from '../../../lib/appearance/appearance';
import { useAppearance } from '../../../lib/appearance/use-appearance';
import { ErrorCopyProvider } from '../../../lib/error-copy';
import { LinkIcon } from '../../../lib/link-status';
import { OfflineApp } from '../../../lib/pwa/offline-app';
import { SyncProvider } from '../../../lib/sync/sync-provider';
import { Toasts } from '../../../lib/toasts';
import { AppHeader } from './app-header';
import { navItems } from './nav-items';
import type { ShellCopy } from './shell-copy';
import { SyncBanner } from './sync-banner';
import { useMotionMode } from './use-motion-mode';

// The app shell (spec 4.3, 9.6, 9.9): the header (app-header.tsx), a banner when sync needs the
// student (4.4.5), the navigation (a bottom bar under 1024 px, the sidebar from 1024 px), and the
// page. The header comes first in the page, so the keyboard reaches it before the bar, as the eye
// does. Switching tabs fades the new page in over 120 ms and never slides (MOT-U-002); the first
// page of a visit shows at once, since a fade would hold back its largest paint (PERF-N-002). The
// theme and motion follow the student's choice in Settings, else the device (SET-F-010,
// SET-F-030): the pre-paint script set them before the first paint, and the shell keeps <html> in
// step as they change. Personal data syncs underneath (SyncProvider), the pages open without a
// connection and a new version announces itself (OfflineApp), and signing out from the header and
// from Settings is one and the same (SignOutProvider).

function NavLink({ href, children, ...rest }: NavLinkProps) {
  return (
    <Link href={href as Route} {...rest}>
      {children}
    </Link>
  );
}

export interface AppShellProps {
  userId: string;
  copy: ShellCopy;
  children: ReactNode;
}

/** The shell for the page shown now. */
export function AppShell(props: AppShellProps) {
  return <AppFrame {...props} pathname={usePathname()} />;
}

/** The shell for a given path: AppShell, and the settings harness (`/e2e/settings`). */
export function AppFrame({
  userId,
  copy,
  pathname,
  children,
}: AppShellProps & { pathname: string }) {
  const appearance = useAppearance();
  const mode = useMotionMode(appearance?.motion ?? null);
  useEffect(() => {
    // Null while hydrating: the pre-paint script's attributes stand until the copy is read.
    if (appearance !== null) applyAppearance(appearance, document.documentElement);
  }, [appearance]);
  // Only a page reached by switching tabs fades in: the first one keeps its plain wrapper.
  const [firstPath] = useState(pathname);
  const [switched, setSwitched] = useState(false);
  if (!switched && pathname !== firstPath) setSwitched(true);
  const fade = switched ? ' app-page--fade' : '';
  const { primary, secondary } = navItems(copy);
  return (
    // Another student's page starts afresh, also when a refresh brings it into this one.
    <SyncProvider key={userId} userId={userId}>
      <OfflineApp pathname={pathname} copy={copy.release} />
      <SignOutProvider pathname={pathname}>
        <MotionRoot mode={mode} className="flex min-h-dvh flex-col lg:pl-[248px]">
          <AppHeader copy={copy} pathname={pathname} />
          <SyncBanner copy={copy.sync} pathname={pathname} />
          <Navigation
            label={copy.navLabel}
            primary={primary}
            secondary={secondary}
            pathname={pathname}
            link={NavLink}
            mark={<LinkIcon />}
          />
          {/* A new element per page, so each tab's page fades in (globals.css, MOT-U-002). It has
              all the height that is left, and so has a page that grows (ATT-U-021). Its end stays
              clear of the bar, and of a toast that stays. */}
          <div
            key={pathname}
            className={`app-page${fade} flex grow flex-col pb-[calc(64px+env(safe-area-inset-bottom)+var(--ui-toast-room))] *:w-full lg:pb-(--ui-toast-room)`}
          >
            <ErrorCopyProvider copy={copy.error}>{children}</ErrorCopyProvider>
          </div>
          <Toasts label={copy.messagesLabel} />
        </MotionRoot>
      </SignOutProvider>
    </SyncProvider>
  );
}
