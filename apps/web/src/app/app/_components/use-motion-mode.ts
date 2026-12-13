'use client';
import { resolveMotionMode, type MotionMode } from '@attendo/ui';
import { useReducedMotion } from '../../../lib/appearance/use-reduced-motion';

// SET-F-030: the choice in force on this device (lib/appearance), else Apple, or None when the
// device asks for reduced motion, following a change live. The server renders Apple; the first
// client render corrects it (the pre-paint script and globals.css keep the first paint still).

export function useMotionMode(choice: MotionMode | null = null): MotionMode {
  return resolveMotionMode(choice, useReducedMotion());
}
