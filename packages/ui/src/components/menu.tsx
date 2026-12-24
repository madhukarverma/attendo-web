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
// goes out of sight with its button, and the pane would swallow the next press.

/** Goes to a page: a destination of the navigation, say. */
export type MenuLink = Pick<NavItem, 'href' | 'label' | 'icon'>;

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
}

export function Menu({ trigger, groups, link = PlainLink }: MenuProps) {
  const [open, setOpen] = useState(false);
  const [present, panel] = usePresence<HTMLDivElement>(open);
  const mode = useMotionRootMode();
  const button = useRef<HTMLButtonElement>(null);
  const scrolled = useRef(false);

  useEffect(() => {
    if (!open) return;
    scrolled.current = false;
    const leave = () => {
      scrolled.current = true;
      setOpen(false);
    };
    window.addEventListener('scroll', leave, { passive: true });
    return () => {
      window.removeEventListener('scroll', leave);
    };
  }, [open]);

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
              // The focus goes back to the button, unless the page would scroll back to it.
              onCloseAutoFocus={(event) => {
                if (scrolled.current) event.preventDefault();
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
  const face = (
    <>
      <ItemIcon size={20} weight="bold" aria-hidden />
      {label}
    </>
  );
  return 'href' in item ? (
    <DropdownMenu.Item asChild>
      <Link href={item.href} className="ui-menu__item">
        {face}
      </Link>
    </DropdownMenu.Item>
  ) : (
    <DropdownMenu.Item className="ui-menu__item" onSelect={item.onSelect}>
      {face}
    </DropdownMenu.Item>
  );
}
