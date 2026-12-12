import type { CSSProperties } from 'react';
import { cx } from './helpers';

// Skeleton (spec 9.6): --surface-2 blocks sized exactly like what they stand for, so nothing moves
// when it arrives. The shimmer runs only in Apple mode (--motion-idle). Hidden from screen
// readers: the list or screen around it says it's loading (aria-busy).

export interface SkeletonProps {
  /** CSS lengths: give the final layout's size. */
  width?: string;
  height: string;
  /** A corner token, such as 'var(--corner-16)'. */
  radius?: string;
  className?: string;
}

export function Skeleton({
  width = '100%',
  height,
  radius = 'var(--corner-10)',
  className,
}: SkeletonProps) {
  const style: CSSProperties = { width, height, borderRadius: radius };
  return <span className={cx('ui-skeleton', className)} style={style} aria-hidden="true" />;
}
