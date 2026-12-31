/** Things appear by `enter` and go to their place by `settle`, as the motion registry times them. */
const MOVES = [
  'opacity var(--motion-enter-duration, 0ms) var(--motion-enter-easing, linear)',
  'translate var(--motion-settle-duration, 0ms) var(--motion-settle-easing, linear)',
].join(', ');

/**
 * For what arrives late at the top of a page, once it is there: it fades in, and the page's blocks
 * below it slide out of its way (9.8). A jump would count as a layout shift (PERF-N-001). Shown at
 * once, it would also count as the page's main content if it is the longest text: Chrome would say
 * that Home, which has been there for seconds, opens only now (PERF-N-002).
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

  for (const block of below) {
    // What arrived a moment ago, or made way for it, goes on from where it is now (MOT-U-009).
    const { opacity, translate } = getComputedStyle(block);
    const [, away = '0'] = translate.split(' ');
    block.style.transition = 'none';
    block.style.opacity = opacity;
    block.style.translate = `0 ${String(by + Number.parseFloat(away))}px`;
  }
  arrived.style.transition = 'none';
  arrived.style.opacity = '0';
  // For good: with a layer of its own it isn't painted again at the end of the fade, which would
  // count after all.
  arrived.style.willChange = 'opacity';
  // The browser has to see them like this, to move them from there.
  arrived.getBoundingClientRect();
  for (const block of [arrived, ...below]) {
    block.style.transition = MOVES;
    block.style.opacity = '';
    block.style.translate = '';
  }
}
