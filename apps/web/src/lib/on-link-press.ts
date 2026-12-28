/**
 * Calls `listener` when a link anywhere on the page is pressed, before the link does anything.
 * Returns what ends it.
 */
export function onLinkPress(listener: () => void): () => void {
  const pressed = ({ target }: MouseEvent) => {
    if (target instanceof Element && target.closest('a')) listener();
  };
  window.addEventListener('click', pressed, true);
  return () => {
    window.removeEventListener('click', pressed, true);
  };
}
