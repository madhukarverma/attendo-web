// User-perceived characters (grapheme clusters), so names in any script are counted and cut the
// way a reader sees them: "प्र" is one character, not three code points.
const segmenter = new Intl.Segmenter('en-IN', { granularity: 'grapheme' });

export function graphemes(text: string): string[] {
  return Array.from(segmenter.segment(text), (part) => part.segment);
}

/** True when the character starts with a letter or a digit, in any script. */
export function isLetterOrDigit(character: string): boolean {
  return /^[\p{L}\p{N}]/u.test(character);
}
