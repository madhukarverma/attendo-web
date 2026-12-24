// Idle loops draw a frame at every refresh of the screen, so they run only where someone can see
// them (spec 9.7, 13.4).

/**
 * Reports whether the element is on screen, in a tab that shows: as soon as the browser knows, then
 * at every change. Returns the function that ends it.
 */
export function watchOnScreen(element: Element, report: (onScreen: boolean) => void): () => void {
  const page = element.ownerDocument;
  let inView = false;
  const update = () => {
    report(inView && !page.hidden);
  };
  const observer = new IntersectionObserver((entries) => {
    inView = entries.at(-1)?.isIntersecting === true;
    update();
  });
  observer.observe(element);
  page.addEventListener('visibilitychange', update);
  return () => {
    observer.disconnect();
    page.removeEventListener('visibilitychange', update);
  };
}
