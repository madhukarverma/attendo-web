import { describe, expect, it } from 'vitest';
import { formatPercent } from './numbers';

describe('4.7 percents', () => {
  it('4.7 a whole percent reads as one', () => {
    expect([0, 74, 75, 100].map(formatPercent)).toEqual(['0%', '74%', '75%', '100%']);
  });
});
