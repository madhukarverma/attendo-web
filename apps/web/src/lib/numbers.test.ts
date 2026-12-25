import { describe, expect, it } from 'vitest';
import { formatPercent } from './numbers';

describe('4.7 percents', () => {
  it('4.7 a whole percent reads as one', () => {
    expect([0, 74, 75, 100].map((percent) => formatPercent(percent))).toEqual([
      '0%',
      '74%',
      '75%',
      '100%',
    ]);
  });

  it('5.1 one with a decimal always shows it', () => {
    expect([0, 74.9, 85.3, 100].map((percent) => formatPercent(percent, 1))).toEqual([
      '0.0%',
      '74.9%',
      '85.3%',
      '100.0%',
    ]);
  });
});
