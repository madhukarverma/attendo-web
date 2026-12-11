// Spec 9.5 radius scale and the concentric rule (DS-U-001).

/** The radius scale in px (9.5), plus `full` for capsules and circles (`--corner-full`). */
export const RADIUS_SCALE = [6, 10, 16, 24, 32] as const;

/** The smallest inner radius the concentric rule gives (`--corner-4`). */
export const CONCENTRIC_FLOOR = 4;

/**
 * DS-U-001: the radius of a box inside another box with padding `padding`. It is
 * max(4, outer - padding), rounded down to the nearest value on the scale, with 4 as the floor.
 * Example: a 24 px card with 16 px padding gives 8, which rounds down to 6.
 */
export function innerRadius(outer: number, padding: number): number {
  if (!Number.isFinite(outer) || !Number.isFinite(padding) || outer < 0 || padding < 0) {
    throw new RangeError(
      `Radius and padding must be finite and not negative: ${String(outer)}, ${String(padding)}`,
    );
  }
  const target = outer - padding;
  let radius: number = CONCENTRIC_FLOOR;
  for (const step of RADIUS_SCALE) {
    if (step <= target) {
      radius = step;
    }
  }
  return radius;
}
