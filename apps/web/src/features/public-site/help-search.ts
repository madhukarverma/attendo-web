// The help page's search box (PUB-F-002): a question matches when every word typed appears in its
// topic, question or answer, ignoring case, accents and the kind of apostrophe. It runs in the
// browser over the page's own text, so it needs no server and works offline.

/** Lower case, without accents, with straight apostrophes and single spaces. */
export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[‘’ʼ]/gu, "'")
    .toLowerCase()
    .replace(/\s+/gu, ' ')
    .trim();
}

/** The words of a query; none when it is blank. */
export function searchTerms(query: string): string[] {
  const text = normalizeSearchText(query);
  return text === '' ? [] : text.split(' ');
}

/** Every term appears somewhere in the text. No terms match everything. */
export function matchesTerms(text: string, terms: readonly string[]): boolean {
  const haystack = normalizeSearchText(text);
  return terms.every((term) => haystack.includes(term));
}
