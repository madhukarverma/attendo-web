// In a file of its own, so that a page which only counts characters, as sign-up does, doesn't load
// it (PERF-N-003).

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
