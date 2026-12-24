// Spec 4.7: numbers read as in Indian English ("en-IN"), like the dates (dates.ts).
const PERCENT = new Intl.NumberFormat('en-IN', { style: 'percent' });

/** A whole percent, such as 85, as "85%". */
export function formatPercent(percent: number): string {
  return PERCENT.format(percent / 100);
}
