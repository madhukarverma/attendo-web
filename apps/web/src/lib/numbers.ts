import type { PercentDecimals } from '@attendo/core';

// Spec 4.7: numbers read as in Indian English ("en-IN"), like the dates (dates.ts).
function percentFormat(decimals: PercentDecimals) {
  return new Intl.NumberFormat('en-IN', {
    style: 'percent',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

const PERCENT = { 0: percentFormat(0), 1: percentFormat(1) };

/** 85 as "85%", or as "85.0%" where a percent has one decimal (5.1). */
export function formatPercent(percent: number, decimals: PercentDecimals = 0): string {
  return PERCENT[decimals].format(percent / 100);
}
