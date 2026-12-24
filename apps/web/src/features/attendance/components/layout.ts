// The boxes of the Classes screen's two views (spec 8.4), which their skeletons take too, so
// nothing moves when they arrive (9.12).

/** List mode's cards, and the width their own layout goes by. */
export const LIST = '@container flex flex-col gap-4';

/** Swipe mode, in the middle and as wide as a phone: the stack takes the height that is left, so
 * the buttons are above the navigation (ATT-U-021). */
export const SWIPE = 'flex w-full max-w-[26rem] grow flex-col gap-2 self-center';
export const STACK = 'max-h-[22rem] grow basis-0';
