'use client';
import { initial } from '@attendo/core';
import { Avatar } from '@attendo/ui/components/avatar';
import { Button } from '@attendo/ui/components/button';
import { Card } from '@attendo/ui/components/card';
import { ErrorNote } from '@attendo/ui/components/error-note';
import { IconButton } from '@attendo/ui/components/icon-button';
import { isCurrentPath, type NavLinkProps } from '@attendo/ui/components/navigation';
import { Spinner } from '@attendo/ui/components/spinner';
import { SignOutIcon, UserIcon } from '@phosphor-icons/react/ssr';
import type { Route } from 'next';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createContext, use, useRef, useState, useTransition, type ComponentProps } from 'react';
import { useStudent } from '../../../features/academics';
import { SignOutNote, type useSignOut } from '../../../features/settings';
import { helpHref } from '../../../lib/copy';
import { LinkIcon } from '../../../lib/link-status';
import { usePart } from '../../../lib/use-part';
import { destination } from './nav-items';
import { ACCOUNT, type ShellCopy } from './shell-copy';
import { SyncStatusChip } from './sync-status-chip';

// The app's header (spec 8.3, 9.9), on every page: the sync chip, on phones a link to
// Notifications, and the avatar, whose menu has what the bottom bar has no room for, and "Sign
// out". On wide screens the sidebar has the pages too. The avatar shows the first letter of the
// student's name, which comes from the shared data on this device: the page the server sends has
// none of it (Stage 2 D3).
//
// The menu is a chunk of its own, for Radix (PERF-N-003), and comes with the first press, or a
// moment earlier with the pointer or the focus. A page takes a while on a slow connection, and the
// menu has gone by then: so the avatar says that it's on its way (PERF-N-004).

const loadMenu = () => import('@attendo/ui/components/menu');

/** What asks for it again, and reports it, is the press (usePart). */
function fetchMenu(): void {
  loadMenu().catch(() => undefined);
}

const Go = createContext<(href: Route) => void>(() => undefined);

function MenuLink({ href, children, ...rest }: NavLinkProps) {
  const go = use(Go);
  return (
    <Link
      href={href as Route}
      // Not fetched ahead: the menu opens for one of the five (OPS-N-006).
      prefetch={false}
      onNavigate={(event) => {
        event.preventDefault();
        go(href as Route);
      }}
      {...rest}
    >
      {children}
    </Link>
  );
}

export interface AppHeaderProps {
  copy: ShellCopy;
  pathname: string;
  signOut: ReturnType<typeof useSignOut>;
}

export function AppHeader({ copy, pathname, signOut }: AppHeaderProps) {
  const academic = useStudent();
  const router = useRouter();
  const [going, startGoing] = useTransition();
  const avatar = useRef<HTMLButtonElement>(null);
  /** The press that asked for the menu: on another page it isn't wanted any more. */
  const [press, setPress] = useState<{ on: string; opened: 'by key' | 'by pointer' } | null>(null);
  if (press !== null && press.on !== pathname) setPress(null);
  const menu = usePart(loadMenu, press !== null);

  const leaving = signOut.state.step === 'busy';
  const busy = leaving || going || (press !== null && menu.state === 'loading');
  const letter =
    academic.state === 'ready' ? initial(academic.value.student.displayName) : undefined;
  const avatarButton = (more?: Partial<ComponentProps<typeof IconButton>>) => (
    <IconButton
      ref={avatar}
      label={leaving ? copy.account.signingOut : copy.account.label}
      aria-haspopup="menu"
      aria-busy={busy || undefined}
      icon={
        <Avatar>{busy ? <Spinner /> : (letter ?? <UserIcon size={20} weight="bold" />)}</Avatar>
      }
      {...more}
    />
  );
  const bell = destination('notifications', copy);
  const note = (
    <SignOutNote
      copy={copy.signOut}
      signOut={signOut}
      refocus={() => {
        avatar.current?.focus();
      }}
    />
  );

  return (
    <>
      <header className="mx-auto flex w-full max-w-[1200px] items-center justify-end gap-2 px-4 pt-4">
        <SyncStatusChip copy={copy.sync} />
        <div className="flex gap-1">
          <Link
            href={bell.href as Route}
            aria-label={bell.label}
            aria-current={isCurrentPath(bell.href, pathname) ? 'page' : undefined}
            className="ui-button ui-icon-button ui-button--ghost lg:hidden"
          >
            <span className="ui-button__icon" aria-hidden="true">
              <LinkIcon>
                <bell.icon size={24} weight="bold" />
              </LinkIcon>
            </span>
          </Link>
          {menu.state === 'ready' ? (
            <Go
              value={(href) => {
                startGoing(() => {
                  router.push(href);
                });
              }}
            >
              <menu.value.Menu
                trigger={avatarButton()}
                opened={press?.opened}
                link={MenuLink}
                groups={[
                  ACCOUNT.map((name) => {
                    const item = destination(name, copy);
                    return { ...item, current: isCurrentPath(item.href, pathname) };
                  }),
                  [
                    {
                      label: copy.account.signOut,
                      icon: SignOutIcon,
                      onSelect: () => {
                        signOut.start('local');
                      },
                    },
                  ],
                ]}
              />
            </Go>
          ) : (
            avatarButton({
              'aria-expanded': false,
              onPointerEnter: fetchMenu,
              onFocus: fetchMenu,
              onClick: ({ detail }) => {
                setPress({ on: pathname, opened: detail === 0 ? 'by key' : 'by pointer' });
              },
            })
          )}
        </div>
      </header>
      <div className="mx-auto w-full max-w-[1200px] px-4 *:mt-4">
        {menu.state === 'failed' && (
          <ErrorNote
            announce
            message={copy.error.codes['SYS-900']}
            code="SYS-900"
            report={{ href: helpHref('SYS-900'), label: copy.error.reportProblem }}
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  avatar.current?.focus();
                  menu.retry();
                }}
              >
                {copy.error.retry}
              </Button>
            }
          />
        )}
        {/* The warning asks something of its own: the card keeps it apart from the page. */}
        {signOut.state.step === 'confirm' ? <Card>{note}</Card> : note}
      </div>
    </>
  );
}
