import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

/**
 * Keeps a panel on the page while it leaves (9.8, `exit`): it's there from the moment it opens
 * until the transitions of its `data-state="closed"` have ended, which is at once where nothing
 * moves. Opened again on its way out, it stays.
 */
export function usePresence<Panel extends Element>(
  open: boolean,
): readonly [present: boolean, panel: RefObject<Panel | null>] {
  const panel = useRef<Panel>(null);
  const [kept, setKept] = useState(open);
  if (open && !kept) setKept(true);
  useLayoutEffect(() => {
    if (open || panel.current === null) return;
    const leaving = panel.current.getAnimations().map(({ finished }) => finished);
    void Promise.allSettled(leaving).then(() => {
      setKept(false);
    });
  }, [open]);
  return [open || kept, panel];
}
