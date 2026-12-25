// Stands in for `next/link` in component tests, where no App Router is mounted: a plain anchor,
// which says what the link would fetch ahead (`data-prefetch`).
//   vi.mock('next/link', () => import('../../../test/link'));
import type { AnchorHTMLAttributes } from 'react';

export default function Link({
  href,
  prefetch,
  children,
  ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: boolean }) {
  return (
    <a href={href} data-prefetch={prefetch} {...rest}>
      {children}
    </a>
  );
}
