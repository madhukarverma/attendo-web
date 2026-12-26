'use client';
import { XIcon } from '@phosphor-icons/react/ssr';
import * as Dialog from '@radix-ui/react-dialog';
import { useMotionValue, type MotionValue } from 'motion/react';
import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { moveTo, setOff, useFinger } from '../motion/finger';
import { MOTION_MODES, type MotionTokens } from '../motion/modes';
import { usePresence } from '../motion/presence';
import { carriedAway, pulledTo } from '../motion/sheet-pull';
import { IconButton } from './icon-button';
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
  /** The button that opens it, where the focus goes when the sheet has left. */
  opener: RefObject<HTMLElement | null>;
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

/** The last part of what is in the sheet: it stays in sight while the rest scrolls under it, where
 * the screen is high enough for both. Not in a grid, whose rows would hold it. */
export function SheetFoot({ children }: { children: ReactNode }) {
  return (
    <div ref={keepClear} className="ui-sheet__foot">
      {children}
    </div>
  );
}

/** What gets the focus scrolls clear of the foot, however tall a note makes it (WCAG 2.4.11). */
function keepClear(foot: HTMLDivElement) {
  const body = foot.closest<HTMLElement>('.ui-sheet__body');
  const watcher = new ResizeObserver(() => {
    body?.style.setProperty('--sheet-foot', `${String(foot.offsetHeight)}px`);
  });
  watcher.observe(foot);
  return () => {
    watcher.disconnect();
    body?.style.removeProperty('--sheet-foot');
  };
}

/** Lets go of the sheet: from where the finger left it, at the finger's speed. */
function release(
  pull: MotionValue<number>,
  to: 'its place' | 'out of sight',
  motion: MotionTokens,
) {
  if (to === 'its place') moveTo(pull, 0, motion.spring.snappy, motion);
  else moveTo(pull, 1, motion.spring.release, motion);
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
  opener,
  children,
  className,
  panel,
  tokens,
}: PanelProps) {
  /** How far a finger has pulled it down, in its own height. */
  const pull = useMotionValue(0);
  const shade = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLSpanElement>(null);

  useLayoutEffect(
    () =>
      pull.on('change', (share) => {
        if (!panel.current || !shade.current) return;
        panel.current.style.transform = `translateY(${String(share * 100)}%)`;
        shade.current.style.opacity = String(1 - share);
      }),
    [pull, panel],
  );

  const { handlers, drop } = useFinger({
    hold: () => {
      // The handle shows on phones only.
      if (!handle.current?.offsetHeight || !panel.current) return null;
      pull.stop();
      return { from: pull.get(), height: panel.current.offsetHeight };
    },
    drag: ({ from, height }, { y }) => {
      pull.set(pulledTo(from, y / height));
    },
    letGo: ({ height }, { y }, { y: speed }, lifted) => {
      setOff(pull, speed / height);
      // A press that didn't move down, or one that the browser took over, closes nothing.
      if (lifted && y > 0 && carriedAway(pull.get(), speed / height)) onClose();
      // Unless the app has closed it: then the effect below sends it off.
      release(pull, 'its place', tokens);
    },
  });

  useLayoutEffect(() => {
    drop();
    // Pulled away, it goes on down as it leaves, and comes back up if it's asked for again.
    if (pull.get() !== 0) release(pull, open ? 'its place' : 'out of sight', tokens);
  }, [open, pull, tokens, drop]);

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
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          opener.current?.focus();
        }}
        // The scrim takes presses beside it. Radix would hear them on its way out as well, and
        // close a sheet that the same press has just opened again.
        onInteractOutside={(event) => {
          event.preventDefault();
        }}
      >
        {/* On its way out it takes no more presses or keys. */}
        <div className={cx('ui-sheet', className)} inert={!open}>
          <div className="ui-sheet__top" {...handlers}>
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
