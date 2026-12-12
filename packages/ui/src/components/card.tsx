import type { HTMLAttributes } from 'react';
import { cx } from './helpers';

// Card (spec 9.6, 9.5): radius 24, padding 16 on phones and 24 from 640 px, --surface. A static
// card has a 1 px --line border; one that opens something (`interactive`) has the chunky 2 px
// border and the solid card shadow.

export interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: 'div' | 'section' | 'article' | 'li';
  interactive?: boolean;
}

export function Card({ as: Tag = 'div', interactive = false, className, ...rest }: CardProps) {
  return (
    <Tag {...rest} className={cx('ui-card', interactive && 'ui-card--interactive', className)} />
  );
}
