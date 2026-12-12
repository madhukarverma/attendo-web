'use client';
import { MotionRoot } from '@attendo/ui/components/motion-root';
import { Navigation, type NavLinkProps } from '@attendo/ui/components/navigation';
import type { Route } from 'next';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { SyncProvider } from '../../../lib/sync/sync-provider';
import { destination, navItems } from './nav-items';
import type { ShellCopy } from './shell-copy';
import { SyncStatusChip } from './sync-status-chip';
import { useMotionMode } from './use-motion-mode';

// The app shell (spec 4.3, 9.6, 9.9): the navigation (a bottom bar under 1024 px, the sidebar from
// 1024 px), the header with the sync chip (4.4.8), and the page. On phones the header also links
// to Notifications and Settings, which the bottom bar has no room for (9.9). Switching tabs fades
// the new page in over 120 ms and never slides (MOT-U-002); the motion follows the device's
// reduced-motion setting (SET-F-030). Personal data syncs underneath (SyncProvider).

function NavLink({ href, children, ...rest }: NavLinkProps) {
  return (
    <Link href={href as Route} {...rest}>
      {children}
    </Link>
  );
}

function HeaderLink({ item }: { item: ReturnType<typeof destination> }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href as Route}
      aria-label={item.label}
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

export function AppShell({ userId, copy, children }: AppShellProps) {
  const pathname = usePathname();
  const mode = useMotionMode();
  const { primary, secondary } = navItems(copy);
  return (
    <SyncProvider userId={userId}>
      <MotionRoot mode={mode} className="min-h-dvh lg:pl-[248px]">
        <Navigation
          label={copy.navLabel}
          primary={primary}
          secondary={secondary}
          pathname={pathname}
          link={NavLink}
        />
        <header className="mx-auto flex max-w-[1200px] items-center justify-end gap-2 px-4 pt-4">
          <SyncStatusChip copy={copy.sync} />
          <div className="flex gap-1 lg:hidden">
            <HeaderLink item={destination('notifications', copy)} />
            <HeaderLink item={destination('settings', copy)} />
          </div>
        </header>
        {/* A new element per page, so each tab's page fades in (globals.css, MOT-U-002). */}
        <div
          key={pathname}
          className="app-page pb-[calc(64px+env(safe-area-inset-bottom))] lg:pb-0"
        >
          {children}
        </div>
      </MotionRoot>
    </SyncProvider>
  );
}
