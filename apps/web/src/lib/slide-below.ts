/** Things appear by `enter` and go to their place by `settle`, as the motion registry times them. */
const MOVES = [
  'opacity var(--motion-enter-duration, 0ms) var(--motion-enter-easing, linear)',
  'translate var(--motion-settle-duration, 0ms) var(--motion-settle-easing, linear)',
].join(', ');

/** How far down a block is from its place: 0, but while it is on its way there. */
function away(block: HTMLElement): number {
  return Number.parseFloat(getComputedStyle(block).translate.split(' ')[1] ?? '0');
}

/** Holds a block as it is now, and as far down as said. */
function hold(block: HTMLElement, down: number): void {
  const { opacity } = getComputedStyle(block);
  block.style.transition = 'none';
  block.style.opacity = opacity;
  block.style.translate = `0 ${String(down)}px`;
}

/** Lets blocks that are held appear, and go to their places. */
function release(blocks: readonly HTMLElement[]): void {
  // The browser has to see them as they are held, to move them from there.
  blocks[0]?.getBoundingClientRect();
  for (const block of blocks) {
    block.style.transition = MOVES;
    block.style.opacity = '';
    block.style.translate = '';
  }
}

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
  // One that waits itself, as below, has no place yet.
  const first = below.find((block) => block.style.display !== 'none');
  const top = first?.offsetTop ?? 0;
  arrived.style.display = 'none';
  const by = (first?.offsetTop ?? 0) - top;

  if (below.some((block) => block.style.translate === '' && away(block) !== 0)) {
    // Something else arrived a moment ago. Chrome takes a block for one that jumped if it gets a new
    // place while it slides, so they stop where they are until that is painted, two frames at most.
    for (const block of below) hold(block, away(block));
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        arrived.style.display = '';
        if (arrived.isConnected) slideBelow(arrived);
        else release(below);
      });
    });
    return;
  }

  arrived.style.display = '';
  // From where they are now, also if that is on the way (MOT-U-009).
  for (const block of below) hold(block, by + away(block));
  arrived.style.transition = 'none';
  arrived.style.opacity = '0';
  // For good: with a layer of its own it isn't painted again at the end of the fade, which would
  // count after all.
  arrived.style.willChange = 'opacity';
  release([arrived, ...below]);
}
