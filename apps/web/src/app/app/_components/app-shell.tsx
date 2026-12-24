'use client';
import { MotionRoot } from '@attendo/ui/components/motion-root';
import { isCurrentPath, Navigation, type NavLinkProps } from '@attendo/ui/components/navigation';
import type { Route } from 'next';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { applyAppearance } from '../../../lib/appearance/appearance';
import { useAppearance } from '../../../lib/appearance/use-appearance';
import { ErrorCopyProvider } from '../../../lib/error-copy';
import { SyncProvider } from '../../../lib/sync/sync-provider';
import { Toasts } from '../../../lib/toasts';
import { destination, navItems } from './nav-items';
import type { ShellCopy } from './shell-copy';
import { SyncBanner } from './sync-banner';
import { SyncStatusChip } from './sync-status-chip';
import { useMotionMode } from './use-motion-mode';

// The app shell (spec 4.3, 9.6, 9.9): the header with the sync chip (4.4.8), a banner when sync
// needs the student (4.4.5), the navigation (a bottom bar under 1024 px, the sidebar from
// 1024 px), and the page. On phones the header also
// links to Notifications and Settings, which the bottom bar has no room for (9.9); it comes first
// in the page, so the keyboard reaches it before the bar, as the eye does. Switching tabs fades
// the new page in over 120 ms and never slides (MOT-U-002); the first page of a visit shows at
// once, since a fade would hold back its largest paint (PERF-N-002). The theme and motion follow
// the student's choice in Settings, else the device (SET-F-010, SET-F-030): the pre-paint script
// set them before the first paint, and the shell keeps <html> in step as they change. Personal
// data syncs underneath (SyncProvider).

function NavLink({ href, children, ...rest }: NavLinkProps) {
  return (
    <Link href={href as Route} {...rest}>
      {children}
    </Link>
  );
}

function HeaderLink({
  item,
  pathname,
}: {
  item: ReturnType<typeof destination>;
  pathname: string;
}) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href as Route}
      aria-label={item.label}
      aria-current={isCurrentPath(item.href, pathname, item.exact) ? 'page' : undefined}
      className="ui-button ui-icon-button ui-button--ghost"
    >
      <span className="ui-button__icon" aria-hidden="true">
        <Icon size={24} weight="bold" />
      </span>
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
      <MotionRoot mode={mode} className="flex min-h-dvh flex-col lg:pl-[248px]">
        <header className="mx-auto flex w-full max-w-[1200px] items-center justify-end gap-2 px-4 pt-4">
          <SyncStatusChip copy={copy.sync} />
          <div className="flex gap-1 lg:hidden">
            <HeaderLink item={destination('notifications', copy)} pathname={pathname} />
            <HeaderLink item={destination('settings', copy)} pathname={pathname} />
          </div>
        </header>
        <SyncBanner copy={copy.sync} pathname={pathname} />
        <Navigation
          label={copy.navLabel}
          primary={primary}
          secondary={secondary}
          pathname={pathname}
          link={NavLink}
        />
        {/* A new element per page, so each tab's page fades in (globals.css, MOT-U-002). It has all
            the height that is left, and so has a page that grows (ATT-U-021). */}
        <div
          key={pathname}
          className={`app-page${fade} flex grow flex-col pb-[calc(64px+env(safe-area-inset-bottom))] *:w-full lg:pb-0`}
        >
          <ErrorCopyProvider copy={copy.error}>{children}</ErrorCopyProvider>
        </div>
        <Toasts label={copy.messagesLabel} />
      </MotionRoot>
    </SyncProvider>
  );
}
