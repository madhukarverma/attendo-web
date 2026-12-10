// Spec 5.1 percent display, used by insights for projections and the report.
// On track: rounded half-up at the precision. Below target: rounded down, so a value under the
// target never displays as the target. Returns the number only; messages add the "%".
import { EPSILON } from '../grades/decimal';

export function displayPercent(percent: number, decimals: 0 | 1, onTrack: boolean): string {
  const scale = decimals === 0 ? 1 : 10;
  const scaled = onTrack
    ? Math.floor(percent * scale + 0.5 + EPSILON)
    : Math.floor(percent * scale + EPSILON);
  return (scaled / scale).toFixed(decimals);
}

/** Spec 5.1 isOnTrack for any percent against a target: percent + EPSILON ≥ target. */
export function meetsTarget(percent: number, targetPercent: number): boolean {
  return percent + EPSILON >= targetPercent;
}
