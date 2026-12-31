/** Lets a block go from where its style has put it to where it belongs, as the registry times it. */
function release(block: HTMLElement, property: 'opacity' | 'translate', motion: string): void {
  const timing = `var(--motion-${motion}-duration, 0ms) var(--motion-${motion}-easing, linear)`;
  block.style.transition = `${property} ${timing}`;
  block.style[property] = '';
}

/**
 * For what arrives late at the top of a page, once it is there: it fades in, and the page's blocks
 * below it slide out of its way (9.8, enter and settle). A jump would count as a layout shift
 * (PERF-N-001). Shown at once, it would also count as the page's main content if it is the longest
 * text: Chrome would say that Home, which has been there for seconds, opens only now (PERF-N-002).
 */
export function slideBelow(arrived: HTMLElement | null | undefined): void {
  if (!arrived) return;
  const below: HTMLElement[] = [];
  let next = arrived.closest('main > *')?.nextElementSibling;
  for (; next; next = next.nextElementSibling) {
    if (next instanceof HTMLElement) below.push(next);
  }
  const top = below[0]?.offsetTop ?? 0;
  const { display } = arrived.style;
  arrived.style.display = 'none';
  const by = (below[0]?.offsetTop ?? 0) - top;
  arrived.style.display = display;

  arrived.style.transition = 'none';
  arrived.style.opacity = '0';
  // For good: with a layer of its own it isn't painted again at the end of the fade, which would
  // count after all.
  arrived.style.willChange = 'opacity';
  for (const block of below) {
    // Still on its way for something that arrived a moment ago, it goes on from there (MOT-U-009).
    const [, away = '0'] = getComputedStyle(block).translate.split(' ');
    block.style.transition = 'none';
    block.style.translate = `0 ${String(by + Number.parseFloat(away))}px`;
  }
  // The browser has to see them like this, to move them from there.
  arrived.getBoundingClientRect();
  release(arrived, 'opacity', 'enter');
  for (const block of below) release(block, 'translate', 'settle');
}
