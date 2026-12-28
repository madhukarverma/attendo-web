// Stands in for `next/link` in component tests, where no App Router is mounted: a plain anchor,
// which says what the link would fetch ahead (`data-prefetch`), and calls `onNavigate`.
//   vi.mock('next/link', () => import('../../../test/link'));
import type { AnchorHTMLAttributes } from 'react';
import { onTestFinished } from 'vitest';

interface LinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  prefetch?: boolean;
  onNavigate?: (event: { preventDefault: () => void }) => void;
}

export default function Link({
  href,
  prefetch,
  onNavigate,
  onClick,
  children,
  ...rest
}: LinkProps) {
  return (
    <a
      href={href}
      data-prefetch={prefetch}
      onClick={(event) => {
        onClick?.(event);
        if (onNavigate === undefined || event.defaultPrevented) return;
        event.preventDefault();
        onNavigate({ preventDefault: () => undefined });
      }}
      {...rest}
    >
      {children}
    </a>
  );
}

const status = { pending: false };

/** @public Read through the mock only, which knip can't see. */
export const useLinkStatus = () => status;

/** For the rest of a test, every link has been pressed, and its page is on its way. */
export function pagesOnTheirWay(): void {
  status.pending = true;
  onTestFinished(() => {
    status.pending = false;
  });
}
