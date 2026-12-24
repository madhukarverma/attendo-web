// How fast a finger lets go, for what it throws: the sheet (9.6), and the cards of 8.4.

/** Where a finger was, and when (its event's `timeStamp`, in ms). */
export interface FingerPoint {
  at: number;
  time: number;
}

/** What counts, in ms: over this long one uneven event can't fake a flick or hide one, and a
 * finger that rests before it lifts throws nothing. */
const LAST_MOMENTS = 100;

/** Its speed as it lets go, per second. */
export function fingerSpeed(path: readonly FingerPoint[], now: number): number {
  const recent = path.filter(({ time }) => now - time < LAST_MOMENTS);
  const from = recent[0];
  const to = recent.at(-1);
  if (!from || !to || now <= from.time) return 0;
  return ((to.at - from.at) / (now - from.time)) * 1000;
}
