'use client';
import { useEffect, useRef, useState } from 'react';
import { watchOnScreen } from '../motion/on-screen';
import { cx } from './helpers';
import { Mascot, type MascotProps } from './mascot';

// A mascot with its idle loop (spec 9.7): happy hops and lands with a squash (MOT-U-005), sad sways
// around its feet, neutral breathes. components.css has the loops: transform only (13.4), still
// in None mode, paused while nobody can see them. Each starts and ends in the same pose, upright
// on its feet, so a new mood shows on the face at once and in the movement when the current loop
// ends, without a jump (MOT-U-009).

export function MovingMascot({ mood = 'happy', className, ...rest }: MascotProps) {
  const stage = useRef<HTMLSpanElement>(null);
  const [onScreen, setOnScreen] = useState(false);
  const [loop, setLoop] = useState(mood);
  // Off screen there is no jump to see, so the loop needn't wait.
  if (!onScreen && loop !== mood) setLoop(mood);
  useEffect(
    () => (stage.current === null ? undefined : watchOnScreen(stage.current, setOnScreen)),
    [],
  );
  return (
    <span
      ref={stage}
      className={cx('ui-mascot-stage', onScreen && 'ui-mascot-stage--on-screen', className)}
      data-loop={loop}
      onAnimationIteration={() => {
        setLoop(mood);
      }}
    >
      <Mascot {...rest} mood={mood} />
    </span>
  );
}
