import { describe, expect, it } from 'vitest';
import { fill, helpHref } from './copy';

describe('4.7 words resolved on the server', () => {
  it('fills the named slots, and leaves one without a value as it is', () => {
    expect(fill('{name} is in {term}, {name}', { name: 'DSA' })).toBe('DSA is in {term}, DSA');
  });

  it("AUTH-F-008 a code's help page", () => {
    expect(helpHref('AUTH-103')).toBe('/help/errors/AUTH-103');
  });
});
