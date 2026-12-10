/**
 * Link detection for plain-text announcements (SEC-S-009). The text is never parsed as HTML: the
 * UI renders text segments as text and wraps each link segment in
 * `<a rel="noopener noreferrer nofollow ugc">`. Only http and https links are produced.
 */
export type TextSegment =
  { kind: 'text'; text: string } | { kind: 'link'; text: string; href: string };

/** Linear-time pattern: a scheme or "www." then everything up to whitespace or a quote. */
const CANDIDATE = /\b(?:https?:\/\/|www\.)[^\s<>"'`]+/gi;
const TRAILING_PUNCTUATION = new Set(['.', ',', ';', ':', '!', '?', ')', ']', '}']);
const MAX_HREF_LENGTH = 2048;

function count(text: string, char: string): number {
  return text.split(char).length - 1;
}

/** Drops punctuation that ends a sentence rather than the link, keeping balanced brackets. */
function trimTrailing(candidate: string): string {
  let url = candidate;
  while (url.length > 0) {
    const last = url.slice(-1);
    if (!TRAILING_PUNCTUATION.has(last)) break;
    if (last === ')' && count(url, '(') >= count(url, ')')) break;
    url = url.slice(0, -1);
  }
  return url;
}

// The authority: a hostname with at least one dot and an optional port. No user info, so
// "https://nitt.edu@evil.example" is never shown as a link to nitt.edu.
const AUTHORITY = /^[\p{L}\p{M}\p{N}-]+(?:\.[\p{L}\p{M}\p{N}-]+)+(?::\d{1,5})?$/u;

function toHref(text: string): string | null {
  const href = /^www\./i.test(text) ? `https://${text}` : text;
  if (href.length > MAX_HREF_LENGTH) return null;
  const afterScheme = href.replace(/^https?:\/\//i, '');
  const authority = afterScheme.replace(/[/?#][\s\S]*$/, '');
  return AUTHORITY.test(authority) ? href : null;
}

export function linkify(text: string): TextSegment[] {
  const segments: TextSegment[] = [];
  let cursor = 0;
  // Text segments never touch each other: each one sits between links or at an end.
  const pushText = (value: string): void => {
    if (value !== '') segments.push({ kind: 'text', text: value });
  };

  for (const match of text.matchAll(CANDIDATE)) {
    const candidate = trimTrailing(match[0]);
    const href = toHref(candidate);
    if (href === null) continue;
    pushText(text.slice(cursor, match.index));
    segments.push({ kind: 'link', text: candidate, href });
    cursor = match.index + candidate.length;
  }
  pushText(text.slice(cursor));
  return segments;
}
