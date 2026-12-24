import type { Route } from 'next';
import type { ErrorCode } from './errors';

// For the words a page resolves on the server from messages/en.json (spec 4.7) and hands to its
// client parts, which run without next-intl.

/** Fills `{name}`-style slots in a string. */
export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (slot, key: string) => values[key] ?? slot);
}

/** An error code's help page (spec 17): "Report this problem", until the form of FDB-F-001. */
export function helpHref(code: ErrorCode): Route {
  return `/help/errors/${code}` as Route;
}
