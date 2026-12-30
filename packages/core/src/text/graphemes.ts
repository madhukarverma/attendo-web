// User-perceived characters (grapheme clusters), so names in any script are counted and cut the
// way a reader sees them: "प्र" is one character, not three code points.

// Set up for the first name that needs it: that alone holds a slow phone up for some 50 ms.
let segmenter: Intl.Segmenter | undefined;

export function graphemes(text: string): string[] {
  // The plain letters, digits and signs of most names are a character each.
  if (/^[ -~]*$/u.test(text)) return Array.from(text);
  segmenter ??= new Intl.Segmenter('en-IN', { granularity: 'grapheme' });
  return Array.from(segmenter.segment(text), (part) => part.segment);
}

/** Whether a character starts with a letter, in any script. */
export function isLetter(character: string): boolean {
  return /^\p{L}/u.test(character);
}

/** Whether it starts with a letter or a digit, in any script. */
export function isLetterOrDigit(character: string): boolean {
  return /^[\p{L}\p{N}]/u.test(character);
}
