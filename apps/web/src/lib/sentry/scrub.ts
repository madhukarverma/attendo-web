// SEC-S-024 and rule 0.4.10: nothing personal reaches Sentry. The SDK's dataCollection options
// already turn off bodies, cookies, headers, query strings and user details (options.ts); these
// functions are the second line, run on every event, breadcrumb and span before it leaves:
// - request bodies, cookies, headers and query strings are dropped;
// - query strings and fragments are cut from every URL;
// - email addresses in any text become [email], and UUIDs (user and row IDs) [id];
// - the user keeps only its id, which callers set to a hashed ID (hashUserId), never an address.
import type { Breadcrumb, BrowserOptions, Event } from '@sentry/nextjs';

/** A span as beforeSendSpan receives it (Sentry 11 streams spans). */
export type StreamedSpan = Parameters<NonNullable<BrowserOptions['beforeSendSpan']>>[0];

const EMAIL = /[\w.!#$%&'*+/=?^`{|}~-]+@[\w-]+(?:\.[\w-]+)+/g;
/** The same, URL-encoded (`%40`), as it appears in paths and encoded query values. */
const ENCODED_EMAIL = /[\w.+-]+%40[\w-]+(?:\.[\w-]+)+/gi;

/** Every email address in the text, plain or URL-encoded, replaced by [email]. */
export function redactEmails(text: string): string {
  return text.replace(EMAIL, '[email]').replace(ENCODED_EMAIL, '[email]');
}

const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;

/**
 * Emails become [email], and UUIDs [id]: a raw user ID (in a path, or a device database's name
 * in an IndexedDB error) is never sent, only the hashed one on the event's user.
 */
export function redactText(text: string): string {
  return redactEmails(text).replace(UUID, '[id]');
}

/** The URL without its query string and fragment; anything else unchanged. */
export function stripQuery(url: string): string {
  const cut = url.search(/[?#]/);
  return cut === -1 ? url : url.slice(0, cut);
}

/** Keys that hold a URL or path in breadcrumb data (fetch, xhr, navigation): cut their queries. */
const URL_KEY = /^(?:url|from|to|http\.url|url\.full|url\.path)$/;
/**
 * Keys dropped from breadcrumb data: query strings and fragments, and `arguments`, where the
 * Console integration keeps whatever was logged (Next.js logs request errors with console.error).
 */
const DROPPED_KEY = /^(?:url\.query|url\.fragment|http\.query|http\.fragment|arguments)$/;
/** Deep enough for any breadcrumb the SDK builds; anything deeper is dropped, not sent. */
const MAX_DEPTH = 6;

/** Strings redacted at any depth, in arrays and objects alike. */
function scrubValue(value: unknown, key: string, depth: number): unknown {
  if (typeof value === 'string') return redactText(URL_KEY.test(key) ? stripQuery(value) : value);
  if (value === null || typeof value !== 'object') return value;
  if (depth >= MAX_DEPTH) return undefined;
  if (Array.isArray(value)) return value.map((item) => scrubValue(item, key, depth + 1));
  return Object.fromEntries(
    Object.entries(value)
      .filter(([k]) => !DROPPED_KEY.test(k))
      .map(([k, v]) => [k, scrubValue(v, k, depth + 1)]),
  );
}

export function scrubBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb {
  return {
    ...breadcrumb,
    ...(breadcrumb.message === undefined ? {} : { message: redactText(breadcrumb.message) }),
    ...(breadcrumb.data === undefined
      ? {}
      : { data: scrubValue(breadcrumb.data, '', 0) as Record<string, unknown> }),
  };
}

/** For beforeSend: returns a scrubbed copy, never drops the event. */
export function scrubEvent<T extends Event>(event: T): T {
  const out: T = { ...event };
  if (out.request) {
    const { url, method } = out.request;
    out.request = {
      ...(url === undefined ? {} : { url: redactText(stripQuery(url)) }),
      ...(method === undefined ? {} : { method }),
    };
  }
  if (out.user) {
    out.user = out.user.id === undefined ? {} : { id: out.user.id };
  }
  if (out.message !== undefined) out.message = redactText(out.message);
  if (out.logentry?.message !== undefined) {
    out.logentry = { ...out.logentry, message: redactText(out.logentry.message) };
  }
  if (out.exception?.values) {
    out.exception = {
      ...out.exception,
      values: out.exception.values.map((value) =>
        value.value === undefined ? value : { ...value, value: redactText(value.value) },
      ),
    };
  }
  if (out.breadcrumbs) out.breadcrumbs = out.breadcrumbs.map(scrubBreadcrumb);
  if (out.transaction !== undefined) out.transaction = redactText(stripQuery(out.transaction));
  // Free-form extras could hold anything; Attendo sends tags (the error code) instead.
  delete out.extra;
  return out;
}

/** Span attributes that can hold personal data and say nothing about performance. */
const DROPPED_ATTRIBUTE =
  /^(?:url\.query|http\.query|client\.address|user\.(?!id$).*|http\.(?:request|response)\.(?:header|body)\..*)$/;
/** Span attributes that hold a URL or path: cut their query strings. */
const URL_ATTRIBUTE = /(?:^|\.)(?:url|target|full|path|route)$/;

function scrubAttribute(key: string, value: unknown): unknown {
  if (typeof value === 'string') {
    return redactText(URL_ATTRIBUTE.test(key) ? stripQuery(value) : value);
  }
  if (value !== null && typeof value === 'object' && 'value' in value) {
    return { ...value, value: scrubAttribute(key, value.value) };
  }
  return value;
}

/** For beforeSendSpan: the span's name and attributes without query strings or personal data. */
export function scrubSpan(span: StreamedSpan): StreamedSpan {
  const attributes = Object.fromEntries(
    Object.entries(span.attributes)
      .filter(([key]) => !DROPPED_ATTRIBUTE.test(key))
      .map(([key, value]) => [key, scrubAttribute(key, value)]),
  );
  return { ...span, name: redactText(stripQuery(span.name)), attributes };
}
