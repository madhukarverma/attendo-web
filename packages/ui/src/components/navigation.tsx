import type { Icon } from '@phosphor-icons/react';
import type { ComponentType, ReactNode } from 'react';
import { cx, isCurrentPath } from './helpers';

/** The rule that marks the current item, for links outside the navigation (the app header). */
export { isCurrentPath };

// Navigation (spec 9.6): on phones a bottom bar with the 5 primary destinations, 64 px plus the
// safe area; from 1024 px a 248 px sidebar with the same 5, then the secondary ones. The selected
// item sits on a --brand capsule with the filled icon; the others use the bold icon. The app
// passes its links (next/link) and labels.
//
// A pressed item takes the capsule at once, and its icon turns into a spinner if its page takes longer
// than 400 ms (PERF-N-004). Only the app's link knows that its page is on its way: it says so with
// a Spinner in the item's `mark`, and components.css does the rest.

export interface NavItem {
  href: string;
  label: string;
  icon: Icon;
  /** Selected only on this exact path (Home), not on its children. */
  exact?: boolean;
}

export interface NavLinkProps {
  href: string;
  className: string;
  'aria-current'?: 'page';
  children: ReactNode;
}

export interface NavigationProps {
  label: string;
  primary: readonly NavItem[];
  secondary?: readonly NavItem[];
  pathname: string;
  /** The app's link component; a plain <a> by default. */
  link?: ComponentType<NavLinkProps>;
  /** Stands in each link: a Spinner while the link's page is on its way, else nothing. */
  mark?: ReactNode;
  className?: string;
}

/** A link where the app passes none of its own. */
export function PlainLink({ children, ...rest }: NavLinkProps) {
  return <a {...rest}>{children}</a>;
}

function Items({
  items,
  pathname,
  Link,
  mark,
  className,
}: {
  items: readonly NavItem[];
  pathname: string;
  Link: ComponentType<NavLinkProps>;
  mark: ReactNode;
  className: string;
}) {
  return (
    <ul className={className}>
      {items.map(({ href, label, icon: ItemIcon, exact }) => {
        const current = isCurrentPath(href, pathname, exact);
        return (
          <li key={href}>
            <Link
              href={href}
              className={cx('ui-nav__item', current && 'ui-nav__item--current')}
              aria-current={current ? 'page' : undefined}
            >
              <span className="ui-nav__icon">
                <ItemIcon size={24} weight={current ? 'fill' : 'bold'} aria-hidden />
                {mark}
              </span>
              <span className="ui-nav__label">{label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function Navigation({
  label,
  primary,
  secondary = [],
  pathname,
  link = PlainLink,
  mark,
  className,
}: NavigationProps) {
  const shared = { pathname, Link: link, mark };
  return (
    <nav aria-label={label} className={cx('ui-nav', className)}>
      <Items {...shared} items={primary} className="ui-nav__list" />
      {secondary.length > 0 && (
        <Items {...shared} items={secondary} className="ui-nav__list ui-nav__list--more" />
      )}
    </nav>
  );
}
