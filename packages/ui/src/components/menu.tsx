'use client';
import type { Icon } from '@phosphor-icons/react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactElement,
} from 'react';
import { usePresence } from '../motion/presence';
import { MotionRoot, useMotionRootMode } from './motion-root';
import { PlainLink, type NavItem, type NavLinkProps } from './navigation';

// Menu: a short list that grows from its button (MOT-U-008), such as the avatar's in the header
// (8.3). It comes and goes with CSS transitions, as simple appearances do (ADR-0028). Radix gives
// it the keys (arrows, Home, End, the first letters, Escape), keeps it on the screen, and returns
// the focus to the button.
//
// A press beside it only closes it. Left to Radix, a finger's tap closed it on its way down, and
// its click then pressed what lay under the finger: a mark, say, which is always the student's own
// action (0.4 rule 8). So a pane over the page takes the whole press, and the menu opens on the
// click as well, or its own tap would end on that pane. Scrolling the page closes it too: the menu
// goes out of sight with its button, and the pane would swallow the next press. So does going back,
// which takes the page away under it.
//
// With Radix it weighs 34 KB, so the app loads this file with the first press on the button, and the
// menu it brings is open from the start (`opened`).

/** Goes to a page: a destination of the navigation, say. */
export interface MenuLink extends Pick<NavItem, 'href' | 'label' | 'icon'> {
  /** It's the page shown now. */
  current?: boolean;
}

/** Does something. */
export interface MenuAction {
  label: string;
  icon: Icon;
  onSelect: () => void;
}

export type MenuItem = MenuLink | MenuAction;

export interface MenuProps {
  /** The button that opens it; its name is the menu's too. */
  trigger: ReactElement;
  /** Groups of items, with a line between them. */
  groups: readonly (readonly MenuItem[])[];
  /** The app's link component; a plain <a> by default. */
  link?: ComponentType<NavLinkProps>;
  /** Open from the start, by the press that loaded it: a pointer's, or a key's. */
  opened?: 'by pointer' | 'by key';
}

export function Menu({ trigger, groups, link = PlainLink, opened }: MenuProps) {
  const [open, setOpen] = useState(opened !== undefined);
  const [openedByKey] = useState(opened === 'by key');
  const [present, panel] = usePresence<HTMLDivElement>(open);
  const mode = useMotionRootMode();
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const leave = () => {
      setOpen(false);
    };
    // The browser tells of a scroll a frame later: one that ended with this press isn't meant.
    const from = window.scrollY;
    const scrolled = () => {
      if (window.scrollY !== from) leave();
    };
    window.addEventListener('scroll', scrolled, { passive: true });
    window.addEventListener('popstate', leave);
    return () => {
      window.removeEventListener('scroll', scrolled);
      window.removeEventListener('popstate', leave);
    };
  }, [open]);

  // A key that opens the menu takes the focus to the first item. Radix sees to that, but it wasn't
  // there yet for the press that loaded it.
  useEffect(() => {
    if (!openedByKey) return;
    const first = panel.current?.querySelector<HTMLElement>('[role="menuitem"]');
    first?.focus({ preventScroll: true });
  }, [openedByKey, panel]);

  return (
    // Not modal: the page behind stays there for a screen reader, which can then leave the menu.
    <DropdownMenu.Root open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenu.Trigger
        ref={button}
        asChild
        onPointerDown={(event) => {
          event.preventDefault();
        }}
        onClick={() => {
          setOpen(!open);
        }}
      >
        {trigger}
      </DropdownMenu.Trigger>
      {present && (
        <DropdownMenu.Portal forceMount>
          <MotionRoot mode={mode}>
            {open && (
              <div
                className="ui-menu__outside"
                aria-hidden="true"
                onClick={() => {
                  setOpen(false);
                }}
              />
            )}
            <DropdownMenu.Content
              ref={panel}
              className="ui-menu"
              align="end"
              sideOffset={8}
              collisionPadding={8}
              onPointerDownOutside={(event) => {
                event.preventDefault();
              }}
              // A screen reader's press reaches the button through the pane: it brings the focus
              // there first, which would close the menu, and its click would open it again.
              onFocusOutside={(event) => {
                if (event.target === button.current) event.preventDefault();
              }}
              // The focus goes back to the button, unless what an item did has moved it on by now.
              // The page stays where it is: it may have been scrolled, or be another one.
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                if (document.activeElement !== document.body) return;
                button.current?.focus({ preventScroll: true });
              }}
              // On its way out it takes no more presses or keys.
              inert={!open}
            >
              {groups.map((items, index) => (
                <Fragment key={items[0]?.label}>
                  {index > 0 && <DropdownMenu.Separator className="ui-menu__line" />}
                  {items.map((item) => (
                    <Item key={item.label} item={item} Link={link} />
                  ))}
                </Fragment>
              ))}
            </DropdownMenu.Content>
          </MotionRoot>
        </DropdownMenu.Portal>
      )}
    </DropdownMenu.Root>
  );
}

function Item({ item, Link }: { item: MenuItem; Link: ComponentType<NavLinkProps> }) {
  const { label, icon: ItemIcon } = item;
  const current = 'href' in item && item.current === true;
  const face = (
    <>
      <ItemIcon size={20} weight={current ? 'fill' : 'bold'} aria-hidden />
      {label}
    </>
  );
  return 'href' in item ? (
    <DropdownMenu.Item asChild>
      <Link href={item.href} className="ui-menu__item" aria-current={current ? 'page' : undefined}>
        {face}
      </Link>
    </DropdownMenu.Item>
  ) : (
    <DropdownMenu.Item className="ui-menu__item" onSelect={item.onSelect}>
      {face}
    </DropdownMenu.Item>
  );
}
