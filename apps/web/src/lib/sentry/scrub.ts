// SEC-S-024 and rule 0.4.10: nothing personal reaches Sentry. The SDK's dataCollection options
// already turn off bodies, cookies, headers, query strings and user details (options.ts); these
// functions are the second line, run on every event and breadcrumb before it leaves:
// - request bodies, cookies, headers and query strings are dropped;
// - query strings and fragments are cut from every URL;
// - email addresses in any text become [email];
// - the user keeps only its id, which callers set to a hashed ID (hashUserId), never an address.
import type { Breadcrumb, BrowserOptions, Event } from '@sentry/nextjs';

/** A span as beforeSendSpan receives it (Sentry 11 streams spans). */
export type StreamedSpan = Parameters<NonNullable<BrowserOptions['beforeSendSpan']>>[0];

const EMAIL = /[\w.!#$%&'*+/=?^`{|}~-]+@[\w-]+(?:\.[\w-]+)+/g;

/** Every email address in the text replaced by [email]. */
export function redactEmails(text: string): string {
  return text.replace(EMAIL, '[email]');
}

/** The URL without its query string and fragment; anything else unchanged. */
export function stripQuery(url: string): string {
  const cut = url.search(/[?#]/);
  return cut === -1 ? url : url.slice(0, cut);
}

/** URL fields in breadcrumb data (fetch, xhr, navigation). */
const URL_KEYS = ['url', 'from', 'to'] as const;

function scrubData(data: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  if (!data) return data;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (typeof value !== 'string') out[key] = value;
    else if ((URL_KEYS as readonly string[]).includes(key))
      out[key] = redactEmails(stripQuery(value));
    else out[key] = redactEmails(value);
  }
  return out;
}

export function scrubBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb {
  return {
    ...breadcrumb,
    ...(breadcrumb.message === undefined ? {} : { message: redactEmails(breadcrumb.message) }),
    ...(breadcrumb.data === undefined ? {} : { data: scrubData(breadcrumb.data) }),
  };
}

/** For beforeSend and beforeSendTransaction: returns a scrubbed copy, never drops the event. */
export function scrubEvent<T extends Event>(event: T): T {
  const out: T = { ...event };
  if (out.request) {
    const { url, method } = out.request;
    out.request = {
      ...(url === undefined ? {} : { url: redactEmails(stripQuery(url)) }),
      ...(method === undefined ? {} : { method }),
    };
  }
  if (out.user) {
    out.user = out.user.id === undefined ? {} : { id: out.user.id };
  }
  if (out.message !== undefined) out.message = redactEmails(out.message);
  if (out.logentry?.message !== undefined) {
    out.logentry = { ...out.logentry, message: redactEmails(out.logentry.message) };
  }
  if (out.exception?.values) {
    out.exception = {
      ...out.exception,
      values: out.exception.values.map((value) =>
        value.value === undefined ? value : { ...value, value: redactEmails(value.value) },
      ),
    };
  }
  if (out.breadcrumbs) out.breadcrumbs = out.breadcrumbs.map(scrubBreadcrumb);
  if (out.transaction !== undefined) out.transaction = redactEmails(stripQuery(out.transaction));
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
    return redactEmails(URL_ATTRIBUTE.test(key) ? stripQuery(value) : value);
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
  return { ...span, name: redactEmails(stripQuery(span.name)), attributes };
}
