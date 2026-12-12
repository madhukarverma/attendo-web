import type { ReactNode } from 'react';
import { motionStyle } from '../motion/css';
import type { MotionMode } from '../motion/modes';
import { cx } from './helpers';

// Sets the motion registry's CSS variables for everything inside (9.8). The app resolves the mode
// (resolveMotionMode: the user's choice, else None under reduced motion) and wraps its shell.
// Without a MotionRoot, components are instant.

export interface MotionRootProps {
  mode: MotionMode;
  children: ReactNode;
  className?: string;
}

export function MotionRoot({ mode, children, className }: MotionRootProps) {
  return (
    <div data-motion={mode} className={cx('ui-motion-root', className)} style={motionStyle(mode)}>
      {children}
    </div>
  );
}
