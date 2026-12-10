// Text helpers shared by the rules. Lengths count Unicode code points, the way Postgres
// `char_length` does, so a limit checked here matches the database's check constraint.

/** Length in code points. */
export function codePointLength(text: string): number {
  return Array.from(text).length;
}

/** The first `length` code points, so a surrogate pair is never cut in half. */
export function codePointPrefix(text: string, length: number): string {
  return Array.from(text).slice(0, length).join('');
}
