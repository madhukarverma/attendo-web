// JSON-LD (PUB-N-004) is the one reviewed use of dangerouslySetInnerHTML (SEC-S-009). The data is
// built in code from en.json and the site address, never from a visitor's input; JSON.stringify
// escapes quotes and backslashes, and every "<" becomes <, so the text can never close the
// script element. A JSON-LD block is data, not script, so the CSP doesn't apply to it.

export function serializeJsonLd(data: object): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      // eslint-disable-next-line no-restricted-syntax -- SEC-S-009's one exception: JSON-LD, escaped by serializeJsonLd.
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
