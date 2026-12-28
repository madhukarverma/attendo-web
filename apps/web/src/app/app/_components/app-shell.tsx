'use client';
import { MotionRoot } from '@attendo/ui/components/motion-root';
import { Navigation, type NavLinkProps } from '@attendo/ui/components/navigation';
import type { Route } from 'next';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { useSignOut } from '../../../features/settings';
import { applyAppearance } from '../../../lib/appearance/appearance';
import { useAppearance } from '../../../lib/appearance/use-appearance';
import { ErrorCopyProvider } from '../../../lib/error-copy';
import { LinkIcon } from '../../../lib/link-status';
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
// step as they change. Personal data syncs underneath (SyncProvider).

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

type FrameProps = AppShellProps & { pathname: string };

/** The shell for a given path: AppShell, and the settings harness (`/e2e/settings`). */
export function AppFrame({ userId, ...frame }: FrameProps) {
  return (
    // Another student's page starts afresh, also when a refresh brings it into this one.
    <SyncProvider key={userId} userId={userId}>
      <Frame {...frame} />
    </SyncProvider>
  );
}

function Frame({ copy, pathname, children }: Omit<FrameProps, 'userId'>) {
  const signOut = useSignOut();
  const appearance = useAppearance();
  const mode = useMotionMode(appearance?.motion ?? null);
  useEffect(() => {
    // Null while hydrating: the pre-paint script's attributes stand until the copy is read.
    if (appearance !== null) applyAppearance(appearance, document.documentElement);
  }, [appearance]);
  // Only a page reached by switching tabs fades in: the first one keeps its plain wrapper.
  const [shown, setShown] = useState({ pathname, fade: '' });
  if (shown.pathname !== pathname) {
    setShown({ pathname, fade: ' app-page--fade' });
    // What was said about signing out stays behind.
    signOut.forget();
  }
  const { primary, secondary } = navItems(copy);
  return (
    <MotionRoot mode={mode} className="flex min-h-dvh flex-col lg:pl-[248px]">
      <AppHeader copy={copy} pathname={pathname} signOut={signOut} />
      <SyncBanner copy={copy.sync} pathname={pathname} />
      <Navigation
        label={copy.navLabel}
        primary={primary}
        secondary={secondary}
        pathname={pathname}
        link={NavLink}
        mark={<LinkIcon />}
      />
      {/* A new element per page, so each tab's page fades in (globals.css, MOT-U-002). It has all
          the height that is left, and so has a page that grows (ATT-U-021). While the student signs
          out it takes no presses: what they saved now would be deleted with the rest (4.4.9). */}
      <div
        key={pathname}
        inert={signOut.state.step === 'busy'}
        className={`app-page${shown.fade} flex grow flex-col pb-[calc(64px+env(safe-area-inset-bottom))] *:w-full lg:pb-0`}
      >
        <ErrorCopyProvider copy={copy.error}>{children}</ErrorCopyProvider>
      </div>
      <Toasts label={copy.messagesLabel} />
    </MotionRoot>
  );
}
