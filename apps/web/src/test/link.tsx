// Stands in for `next/link` in component tests, where no App Router is mounted: a plain anchor.
//   vi.mock('next/link', () => import('../../../test/link'));
import type { AnchorHTMLAttributes } from 'react';

export default function Link({
  href,
  children,
  ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return (
    <a href={href} {...rest}>
      {children}
    </a>
  );
}
