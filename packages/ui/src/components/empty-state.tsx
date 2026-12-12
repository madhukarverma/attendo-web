import type { ReactNode } from 'react';
import { cx } from './helpers';

// EmptyState (spec 9.6, 9.12): the mascot at 120 px, a title, one sentence in --ink-2, and an
// optional primary action. Mascots arrive with their stage; until then the slot takes any
// illustration.

export interface EmptyStateProps {
  title: string;
  text: string;
  illustration?: ReactNode;
  action?: ReactNode;
  /** The title's heading level, to keep the page outline in order (9.3: h3 by default). */
  headingLevel?: 2 | 3;
  className?: string;
}

export function EmptyState({
  title,
  text,
  illustration,
  action,
  headingLevel = 3,
  className,
}: EmptyStateProps) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <div className={cx('ui-empty', className)}>
      {illustration !== undefined && <div className="ui-empty__art">{illustration}</div>}
      <Heading className="ui-empty__title">{title}</Heading>
      <p className="ui-empty__text">{text}</p>
      {action !== undefined && <div className="ui-empty__action">{action}</div>}
    </div>
  );
}
