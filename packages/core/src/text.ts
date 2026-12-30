// Text helpers shared by the rules. Lengths count Unicode code points, the way Postgres
// `char_length` does, so a limit checked here matches the database's check constraint.

/** Control characters that end a line or a page: a line break in a slide's title is `\v`. */
const BREAKS = /[\v\f\u0085]/gu;

/** The other control characters, but for a tab and the usual ends of a line; halves of an emoji. */
const UNREADABLE = /[^\P{Cc}\t\n\r]|\p{Cs}/gu;

/**
 * The text without the characters that nobody can read or keep. Text copied from a PDF can hold a
 * NUL, which no field shows and Postgres doesn't have; a cut can leave half an emoji, which JSON
 * can't carry. Either one has the server refuse the whole call it is in. What parts two words
 * leaves a space.
 */
export function cleanText(text: string): string {
  return text.replace(BREAKS, ' ').replace(UNREADABLE, '');
}

/** Length in code points. */
export function codePointLength(text: string): number {
  return Array.from(text).length;
}
