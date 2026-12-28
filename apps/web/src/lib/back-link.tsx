import { CaretLeftIcon } from '@phosphor-icons/react/ssr';
import type { Route } from 'next';
import Link from 'next/link';
import { LinkIcon } from './link-status';

/** The way back to the page that this one belongs to, above its title. */
export function BackLink({ href, label }: { href: Route; label: string }) {
  return (
    <Link href={href} className="ui-button ui-button--ghost ui-button--sm">
      <span className="ui-button__icon" aria-hidden="true">
        <LinkIcon>
          <CaretLeftIcon size={20} weight="bold" />
        </LinkIcon>
      </span>
      <span className="ui-button__label">{label}</span>
    </Link>
  );
}
