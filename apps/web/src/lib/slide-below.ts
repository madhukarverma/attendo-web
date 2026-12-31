import { useState } from 'react';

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

/**
 * Holds the blocks that got another place, `by` so far from it, where they are now, also if that is
 * on the way to one (MOT-U-009), and says which these are. The others are left alone: Chrome also
 * takes a block for one that jumped if it gets a place while it slides nowhere.
 */
function holdMoved(blocks: readonly HTMLElement[], by: readonly number[]): HTMLElement[] {
  return blocks.filter((block, at) => {
    const down = (by[at] ?? 0) + away(block);
    if (down === 0 && block.style.translate === '') return false;
    hold(block, down);
    return true;
  });
}

/** Lets blocks that are held appear, and go to their places. */
function release(blocks: readonly HTMLElement[]): void {
  // The browser has to see them as they are held, to move them from there.
  document.body.getBoundingClientRect();
  for (const block of blocks) {
    block.style.transition = MOVES;
    block.style.opacity = '';
    block.style.translate = '';
  }
}

/** A page's blocks, one below the other or in columns; `data-blocks` is a list of more, as on Home. */
const BLOCK = 'main > *, [data-blocks] > *';

/** The blocks after the one that this is in. */
function blocksAfter(arrived: HTMLElement): HTMLElement[] {
  const after: HTMLElement[] = [];
  let block = arrived.closest(BLOCK);
  while (block) {
    for (let next = block.nextElementSibling; next; next = next.nextElementSibling) {
      if (next instanceof HTMLElement) after.push(next);
    }
    block = block.parentElement?.closest(BLOCK) ?? null;
  }
  return after;
}

/** What has arrived but doesn't show yet, and the blocks that stand still until it does. */
const waiting = new Set<HTMLElement>();
const still = new Set<HTMLElement>();

/** Fades in what has arrived, and has the blocks below it slide on from where they are now. */
function show(arrived: readonly HTMLElement[]): void {
  const moved = new Set(still);
  still.clear();
  for (const part of arrived) {
    const below = blocksAfter(part);
    part.style.display = 'none';
    const tops = below.map((block) => block.offsetTop);
    part.style.display = '';
    const by = below.map((block, at) => (tops[at] ?? 0) - block.offsetTop);
    for (const block of holdMoved(below, by)) moved.add(block);
  }
  for (const part of arrived) {
    part.style.transition = 'none';
    part.style.opacity = '0';
    // For good: with a layer of its own it isn't painted again at the end of the fade, which would
    // count after all.
    part.style.willChange = 'opacity';
    moved.add(part);
  }
  release([...moved]);
}

/**
 * For what arrives late on a page, once it is there: it fades in, and the blocks below it slide out
 * of its way (9.8). A jump would count as a layout shift (PERF-N-001). Shown at once, it would also
 * count as the page's main content if it is the longest text: Chrome would say that Home, which has
 * been there for seconds, opens only now (PERF-N-002).
 */
export function slideBelow(arrived: HTMLElement | null | undefined): void {
  if (!arrived) return;
  const below = blocksAfter(arrived);
  if (waiting.size === 0 && below.every((block) => away(block) === 0)) {
    show([arrived]);
    return;
  }
  // Something else arrived a moment ago. Chrome takes a block for one that jumped if it gets a new
  // place while it slides, so they stop where they are until that is painted, two frames later.
  arrived.style.display = 'none';
  for (const block of holdMoved(below, [])) still.add(block);
  const all = waiting.add(arrived).size;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      // What came meanwhile may have stopped more blocks: then all of it shows after its wait.
      if (waiting.size !== all) return;
      const parts = [...waiting].filter((part) => part.isConnected);
      waiting.clear();
      show(parts);
    });
  });
}

/**
 * `slideBelow`, for what a part of a page shows once it knows it: as the ref of that. Undefined where
 * it is there from the part's first render, with what is below it, and so moves nothing.
 */
export function useSlideBelow(there: boolean): typeof slideBelow | undefined {
  const [late] = useState(!there);
  return late ? slideBelow : undefined;
}

/** Has `change` give these blocks other places, and lets them slide there from where they are. */
export function slideTo(blocks: readonly HTMLElement[], change: () => void): void {
  const from = blocks.map((block) => block.offsetTop);
  change();
  release(
    holdMoved(
      blocks,
      blocks.map((block, at) => (from[at] ?? 0) - block.offsetTop),
    ),
  );
}
