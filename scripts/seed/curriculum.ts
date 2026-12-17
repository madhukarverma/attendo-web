// Curriculum import rules (spec 20.3): how the `topics` and `outcomes` text of
// seed/nitt_mca_curriculum.csv becomes topic chips and outcome lines.

// Leading "and ", "along with " and list dashes (hyphen or en dash, alone or before a space),
// however many come in a row. The source's dash-separated lists leave dashes where they wrap a
// line; a lone dash leaves an empty part, which is dropped.
const LEADING_JOINERS = /^(?:(?:and|along with)\s+|[-\u2013](?:\s+|$))+/i;

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Splits on commas that aren't inside round or square brackets. */
function splitOutsideBrackets(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of text) {
    if (char === '(' || char === '[') depth += 1;
    else if ((char === ')' || char === ']') && depth > 0) depth -= 1;
    if (char === ',' && depth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  parts.push(current);
  return parts;
}

/**
 * Topics (20.3): split on commas outside brackets; trim each part and remove a trailing full
 * stop; remove leading "and ", "along with " and list dashes; drop empty parts; capitalise the
 * first letter.
 * Lab experiments had their own commas turned into " / " in the seed, so each stays one topic.
 */
export function splitTopics(text: string): string[] {
  return splitOutsideBrackets(text)
    .map((part) =>
      part
        .trim()
        .replace(/\.$/, '')
        .trim()
        .replace(LEADING_JOINERS, '')
        .trim(),
    )
    .filter((part) => part !== '')
    .map(capitalise);
}

/** Outcomes (20.3): split on semicolons; trim, remove trailing full stops, capitalise. */
export function splitOutcomes(text: string): string[] {
  return text
    .split(';')
    .map((part) => part.trim().replace(/\.+$/, '').trim())
    .filter((part) => part !== '')
    .map(capitalise);
}
