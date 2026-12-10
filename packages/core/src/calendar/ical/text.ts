// RFC 5545 text rules: escaping (3.3.11), line folding at 75 octets (3.1) and CRLF endings.

/** Escapes a TEXT value: backslash, semicolon, comma and newlines. */
export function escapeText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

/** UTF-8 size of one character from a `for...of` walk (a surrogate pair is one character). */
function utf8Length(char: string): number {
  if (char.length > 1) return 4;
  const code = char.charCodeAt(0);
  if (code < 0x80) return 1;
  return code < 0x800 ? 2 : 3;
}

const MAX_OCTETS = 75;

/**
 * Folds a content line so no physical line is longer than 75 octets, never splitting a UTF-8
 * character. Continuation lines start with one space, which counts towards their 75.
 */
export function foldLine(line: string): string {
  const out: string[] = [];
  let current = '';
  let octets = 0;
  for (const char of line) {
    const size = utf8Length(char);
    if (octets + size > MAX_OCTETS) {
      out.push(current);
      current = ' ';
      octets = 1;
    }
    current += char;
    octets += size;
  }
  out.push(current);
  return out.join('\r\n');
}
