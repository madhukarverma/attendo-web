import { describe, expect, it } from 'vitest';
import { matchesTerms, normalizeSearchText, searchTerms } from './help-search';

// PUB-F-002: the help page's search box matches every word typed, whatever the case, accents or
// apostrophes.

describe('PUB-F-002 help search', () => {
  it('PUB-F-002 folds case, accents, curly apostrophes and spaces', () => {
    expect(normalizeSearchText('  Don’t  MISS\tCafé ')).toBe("don't miss cafe");
    expect(searchTerms('   ')).toEqual([]);
    expect(searchTerms('Can  MISS')).toEqual(['can', 'miss']);
  });

  it('PUB-F-002 needs every word, in any order, anywhere in the text', () => {
    const text = 'Attendance. What does "Can miss 3" mean? You can miss the next 3 classes.';
    expect(matchesTerms(text, searchTerms('miss attendance'))).toBe(true);
    expect(matchesTerms(text, searchTerms('miss teacher'))).toBe(false);
    expect(matchesTerms(text, searchTerms('"can miss'))).toBe(true);
    expect(matchesTerms(text, [])).toBe(true);
  });
});
