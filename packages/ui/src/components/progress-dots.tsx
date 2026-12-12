import { cx, dotStates } from './helpers';

// The onboarding step dots (ONB-F-005, 9.6): done steps in --ink, the current one larger in
// --brand, the rest --line. The app gives the label ("Step 2 of 4") from its strings.

export interface ProgressDotsProps {
  count: number;
  /** Counted from 1. */
  current: number;
  label: string;
  className?: string;
}

export function ProgressDots({ count, current, label, className }: ProgressDotsProps) {
  return (
    <div className={cx('ui-dots', className)} role="img" aria-label={label}>
      {dotStates(count, current).map((state, index) => (
        // The steps are a fixed sequence that never reorders, so the position is a stable key.
        <span
          key={`step-${String(index)}`}
          className={cx('ui-dots__dot', `ui-dots__dot--${state}`)}
        />
      ))}
    </div>
  );
}
