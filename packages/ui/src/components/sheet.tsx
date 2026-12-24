'use client';
import { XIcon } from '@phosphor-icons/react/ssr';
import * as Dialog from '@radix-ui/react-dialog';
import { animateSingleValue, useMotionValue, type MotionValue } from 'motion/react';
import { useLayoutEffect, useRef, type PointerEvent, type ReactNode, type RefObject } from 'react';
import { fingerSpeed, type FingerPoint } from '../motion/finger';
import { MOTION_MODES, type MotionTokens } from '../motion/modes';
import { usePresence } from '../motion/presence';
import { carriedAway, pulledTo } from '../motion/sheet-pull';
import { IconButton } from './button';
import { cx } from './helpers';
import { MotionRoot, useMotionRootMode } from './motion-root';

// Sheet (spec 9.6): from below on phones, with a handle to pull it down by, and a centred dialog
// on wider screens. Its button, Escape and a press beside it close it too. Only its top part takes
// the swipe: the rest scrolls, and a stray swipe there must not close a half-filled form.
//
// It comes and goes with CSS transitions (components.css), and a Motion value adds a finger's pull
// to that (MOT-U-009, ADR-0028): 1:1 while it holds, then a spring that starts at its speed. Radix
// keeps the focus inside and gives it back. With the two this file weighs some 38 KB, so the app
// loads it with the first sheet.

export interface SheetProps {
  open: boolean;
  /** Asks the app to close it. The sheet leaves when `open` turns false, else it springs back. */
  onClose: () => void;
  title: string;
  /** What the button that closes it says to a screen reader. */
  closeLabel: string;
  children: ReactNode;
  className?: string;
}

export function Sheet({ open, onClose, ...content }: SheetProps) {
  const [present, panel] = usePresence<HTMLDivElement>(open);
  const mode = useMotionRootMode();
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      {present && (
        <Dialog.Portal forceMount>
          <MotionRoot mode={mode}>
            <Panel
              {...content}
              open={open}
              onClose={onClose}
              panel={panel}
              tokens={MOTION_MODES[mode]}
            />
          </MotionRoot>
        </Dialog.Portal>
      )}
    </Dialog.Root>
  );
}

/** Lets go of the sheet: from where the finger left it, at the finger's speed. */
function release(
  pull: MotionValue<number>,
  to: 'its place' | 'out of sight',
  motion: MotionTokens,
) {
  const target = to === 'its place' ? 0 : 1;
  if (motion.enabled) {
    animateSingleValue(pull, target, motion.spring[target === 0 ? 'snappy' : 'release']);
  } else pull.jump(target);
}

interface PanelProps extends SheetProps {
  panel: RefObject<HTMLDivElement | null>;
  tokens: MotionTokens;
}

function Panel({
  open,
  onClose,
  title,
  closeLabel,
  children,
  className,
  panel,
  tokens,
}: PanelProps) {
  /** How far a finger has pulled it down, in its own height. */
  const pull = useMotionValue(0);
  const shade = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLSpanElement>(null);
  const opener = useRef<Element | null>(null);
  const held = useRef<{
    by: number;
    from: number;
    start: number;
    height: number;
    path: FingerPoint[];
  }>(null);

  useLayoutEffect(
    () =>
      pull.on('change', (share) => {
        if (!panel.current || !shade.current) return;
        panel.current.style.transform = `translateY(${String(share * 100)}%)`;
        shade.current.style.opacity = String(1 - share);
      }),
    [pull, panel],
  );

  useLayoutEffect(() => {
    held.current = null;
    // Pulled away, it goes on down as it leaves, and comes back up if it's asked for again.
    if (pull.get() !== 0) release(pull, open ? 'its place' : 'out of sight', tokens);
  }, [open, pull, tokens]);

  const hold = (event: PointerEvent<HTMLElement>) => {
    // The handle shows on phones only. One finger, or the mouse's main button.
    if (!handle.current?.offsetHeight || !panel.current || !event.isPrimary || event.button !== 0) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    pull.stop();
    held.current = {
      by: event.pointerId,
      from: pull.get(),
      start: event.clientY,
      height: panel.current.offsetHeight,
      path: [{ at: event.clientY, time: event.timeStamp }],
    };
  };
  const drag = (event: PointerEvent) => {
    if (held.current?.by !== event.pointerId) return;
    const { from, start, height, path } = held.current;
    path.push({ at: event.clientY, time: event.timeStamp });
    pull.set(pulledTo(from, (event.clientY - start) / height));
  };
  const letGo = (event: PointerEvent) => {
    if (held.current?.by !== event.pointerId) return;
    const { start, height, path } = held.current;
    held.current = null;
    // The value takes the finger's speed: its own, from its last two frames, is a rough guess.
    const speed = fingerSpeed(path, event.timeStamp) / height;
    pull.setWithVelocity(pull.get() - speed / 100, pull.get(), 10);
    // A press that didn't move down, or one that the browser took over, closes nothing.
    const down = event.type === 'pointerup' && event.clientY > start;
    if (down && carriedAway(pull.get(), speed)) onClose();
    // Unless the app has closed it: then the effect above sends it off.
    release(pull, 'its place', tokens);
  };

  return (
    <>
      {/* Closed, it lets presses through to the page at once. */}
      <Dialog.Overlay
        className="ui-scrim"
        style={{ pointerEvents: open ? 'auto' : 'none' }}
        onClick={onClose}
      >
        <div ref={shade} className="ui-scrim__shade" />
      </Dialog.Overlay>
      <Dialog.Content
        asChild
        ref={panel}
        aria-describedby={undefined}
        onOpenAutoFocus={() => {
          opener.current = document.activeElement;
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (opener.current instanceof HTMLElement) opener.current.focus();
        }}
        // The scrim takes presses beside it. Radix would hear them on its way out as well, and
        // close a sheet that the same press has just opened again.
        onInteractOutside={(event) => {
          event.preventDefault();
        }}
      >
        {/* On its way out it takes no more presses or keys. */}
        <div className={cx('ui-sheet', className)} inert={!open}>
          <div
            className="ui-sheet__top"
            onPointerDown={hold}
            onPointerMove={drag}
            onPointerUp={letGo}
            onPointerCancel={letGo}
          >
            <span ref={handle} className="ui-sheet__handle" aria-hidden="true" />
            <Dialog.Title className="ui-sheet__title">{title}</Dialog.Title>
          </div>
          <Dialog.Close asChild>
            <IconButton
              className="ui-sheet__close"
              label={closeLabel}
              icon={<XIcon size={24} weight="bold" />}
            />
          </Dialog.Close>
          <div className="ui-sheet__body">{children}</div>
        </div>
      </Dialog.Content>
    </>
  );
}
