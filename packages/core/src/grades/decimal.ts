// Exact decimal helpers for grades (spec 5.6, Stage 7 plan D3).
// Credits and grade points are numeric(3,1) in Postgres, so they are whole numbers of tenths.
// Working in tenths keeps every sum exact, and rounding happens once, on the exact fraction.

/** Floating-point tolerance shared by every section 5 comparison. */
export const EPSILON = 1e-9;

/** A numeric(3,1) value as a whole number of tenths: 3 → 30, 7.5 → 75. */
export function toTenths(value: number): number {
  return Math.round(value * 10);
}

/**
 * Rounds numerator / denominator to the nearest whole number, halves rounding up.
 * Both must be whole numbers, numerator ≥ 0 and denominator > 0. Exact: no floating-point
 * division is involved until the remainder is gone.
 */
export function divideRoundHalfUp(numerator: number, denominator: number): number {
  const doubled = 2 * numerator + denominator;
  const divisor = 2 * denominator;
  return (doubled - (doubled % divisor)) / divisor;
}

/** A whole number of hundredths as a 2-decimal string: 913 → "9.13", 900 → "9.00". */
export function formatHundredths(hundredths: number): string {
  const whole = Math.floor(hundredths / 100);
  const fraction = hundredths % 100;
  return `${String(whole)}.${String(fraction).padStart(2, '0')}`;
}

/** Spec 5.6: clamp(value, low, high). */
export function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

/**
 * A percent to one decimal, rounded half-up (plan D10: the precision of the subject page in 5.1).
 * 85.25 → "85.3", 70 → "70.0".
 */
export function formatPercentOneDecimal(percent: number): string {
  return (Math.floor(percent * 10 + 0.5 + EPSILON) / 10).toFixed(1);
}
