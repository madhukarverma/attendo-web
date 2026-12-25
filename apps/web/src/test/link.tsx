// Stands in for `next/link` in component tests, where no App Router is mounted: a plain anchor,
// which says what the link would fetch ahead (`data-prefetch`), and calls its `onNavigate` instead
// of opening the page.
//   vi.mock('next/link', () => import('../../../test/link'));
import type { AnchorHTMLAttributes, MouseEvent } from 'react';

export default function Link({
  href,
  prefetch,
  onNavigate,
  children,
  ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  prefetch?: boolean;
  onNavigate?: () => void;
}) {
  const open = onNavigate && {
    onClick(event: MouseEvent) {
      event.preventDefault();
      onNavigate();
    },
  };
  return (
    <a href={href} data-prefetch={prefetch} {...open} {...rest}>
      {children}
    </a>
  );
}
