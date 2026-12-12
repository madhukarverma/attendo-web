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
      // No swipe to dismiss until gestures arrive with Motion values (Stage 2, MOT-U-009):
      // sonner's swipe-out runs CSS keyframes. Toasts leave on their own or through their action.
      swipeDirections={[]}
      duration={TOAST_DURATION_MS}
      offset={{ bottom: 'var(--ui-nav-clearance)' }}
      mobileOffset={{ bottom: 'var(--ui-nav-clearance)' }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast: 'ui-toast',
          title: 'ui-toast__title',
          actionButton: 'ui-toast__action',
        },
      }}
    />
  );
}

export interface ToastAction {
  label: string;
  onClick: () => void;
}

/** Shows a toast; with an action, a button such as "Undo" beside the message. */
export function showToast(message: string, action?: ToastAction): void {
  toast(message, action ? { action: { label: action.label, onClick: action.onClick } } : {});
}
