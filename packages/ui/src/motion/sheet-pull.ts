// How a finger moves the sheet (spec 9.6, 9.8), as pure rules; sheet.tsx gives them the finger and
// Motion's value. A pull counts in the sheet's own height: 0 is its place, 1 is out of sight.

/** Apple's rubber band: how much of a pull still moves the sheet above its place. */
const RESISTANCE = 0.55;

/** How far a flick carries, in seconds of its speed: as far as a page scrolls on once let go. */
const REACH = 0.5;

/** Where a finger holds the sheet: right under it, and less and less so above the sheet's place. */
export function pulledTo(from: number, down: number): number {
  const pull = from + down;
  const up = -pull * RESISTANCE;
  return up > 0 ? -up / (1 + up) : pull;
}

/** Whether a sheet that is let go leaves: when its speed carries it past half of its height. */
export function carriedAway(pull: number, velocity: number): boolean {
  return pull + velocity * REACH > 0.5;
}
