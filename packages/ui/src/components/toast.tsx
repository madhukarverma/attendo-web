'use client';
import { Toaster as SonnerToaster, toast } from 'sonner';

// Toast (spec 9.6): bottom centre above the navigation, radius 16, --ink with --paper text, an
// optional action such as "Undo", 5 seconds. Sonner places and stacks them; components.css
// styles them and times their entry from the motion registry. The labels come from the app.

export const TOAST_DURATION_MS = 5_000;

export interface ToasterProps {
  /** Names the region the toasts appear in, from the app's strings ("Notifications"). Sonner
   * adds its keyboard shortcut to it (Alt+T moves focus to the toasts). */
  label: string;
}

/** Put once in the app shell. */
export function Toaster({ label }: ToasterProps) {
  return (
    <SonnerToaster
      containerAriaLabel={label}
      className="ui-toaster"
      position="bottom-center"
      // No swipe to dismiss: sonner's swipe-out runs CSS keyframes, which can't be interrupted
      // (MOT-U-009). Toasts leave on their own or through their action.
      swipeDirections={[]}
      duration={TOAST_DURATION_MS}
      offset={{ bottom: 'var(--ui-nav-clearance)' }}
      mobileOffset={{ bottom: 'var(--ui-nav-clearance)' }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast: 'ui-toast',
          content: 'ui-toast__message',
          actionButton: 'ui-toast__action',
        },
      }}
    />
  );
}

export interface ToastOptions {
  /** A button beside the message, such as "Undo". The toast goes when it is pressed. */
  action?: { label: string; onClick: () => void };
  /**
   * One toast at a time shows for a slot: a new one takes the place of the one before without
   * moving (MOT-U-002), for 5 seconds of its own.
   */
  slot?: string;
}

/** The toast that each slot shows, until it leaves: one on its way out would go all the same. */
const inSlot = new Map<string, { id: number | string; duration: number }>();

export function showToast(message: string, { action, slot }: ToastOptions = {}): void {
  const last = slot === undefined ? undefined : inSlot.get(slot);
  // Sonner gives a toast that changes its whole time only with another duration. With the same one,
  // the time that the mouse or a hidden tab took from the last toast would be this one's loss.
  const duration = TOAST_DURATION_MS + (last?.duration === TOAST_DURATION_MS ? 1 : 0);
  const leaves = () => {
    // By now the slot may have a new one.
    if (slot !== undefined && inSlot.get(slot)?.id === id) inSlot.delete(slot);
  };
  const id = toast(message, {
    id: last?.id,
    duration,
    action: action && {
      label: action.label,
      onClick() {
        if (slot !== undefined) hideToast(slot);
        action.onClick();
      },
    },
    onAutoClose: leaves,
    onDismiss: leaves,
  });
  if (slot !== undefined) inSlot.set(slot, { id, duration });
}

/** Takes a slot's toast away, such as when the student leaves its screen. */
export function hideToast(slot: string): void {
  const last = inSlot.get(slot);
  if (last === undefined) return;
  inSlot.delete(slot);
  toast.dismiss(last.id);
}
