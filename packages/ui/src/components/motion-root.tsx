'use client';
import { createContext, use, type ReactNode } from 'react';
import { motionStyle } from '../motion/css';
import type { MotionMode } from '../motion/modes';
import { cx } from './helpers';

// Sets the motion registry's CSS variables for everything inside (9.8). The app resolves the mode
// (resolveMotionMode: the user's choice, else None under reduced motion) and wraps its shell.
// Without a MotionRoot, components are instant.

const Mode = createContext<MotionMode>('none');

/**
 * The mode of the MotionRoot above, for what its CSS variables don't reach: gestures, and the
 * panels that sit outside the app's elements (a sheet, a menu) and bring a MotionRoot of their own.
 */
export function useMotionRootMode(): MotionMode {
  return use(Mode);
}

export interface MotionRootProps {
  mode: MotionMode;
  children: ReactNode;
  className?: string;
}

export function MotionRoot({ mode, children, className }: MotionRootProps) {
  return (
    <div data-motion={mode} className={cx('ui-motion-root', className)} style={motionStyle(mode)}>
      <Mode value={mode}>{children}</Mode>
    </div>
  );
}
