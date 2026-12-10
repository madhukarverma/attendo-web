// The Web Push payload and options (NTF-F-004, NTF-F-007, plan clarification k).
import type { NotificationAction, NotificationRefType } from './plan';
import type { NotificationKind } from './prefs';

/** Column limits in 6.5. */
export const TITLE_MAX = 80;
export const BODY_MAX = 200;
/** Safely under the 4 KB Web Push limit after encryption overhead. */
export const MAX_PAYLOAD_BYTES = 3000;

const ELLIPSIS = '…';
const FALLBACK_URL = '/app/notifications';

/** Trims, and cuts to `max` characters (code points) ending in "…" when longer. */
export function fitText(text: string, max: number): string {
  const chars = Array.from(text.trim());
  if (chars.length <= max) return chars.join('');
  return (
    chars
      .slice(0, max - 1)
      .join('')
      .trimEnd() + ELLIPSIS
  );
}

/** A path on this site: one leading slash, no scheme, host or backslash. */
export function isSameOriginPath(url: string): boolean {
  return /^\/(?![/\\])[^\s\\]*$/.test(url);
}

/** UTF-8 length of a string. Each half of a surrogate pair counts 2, so a pair counts 4. */
function utf8Length(text: string): number {
  let bytes = 0;
  for (let index = 0; index < text.length; index += 1) {
    const unit = text.charCodeAt(index);
    bytes += unit < 0x80 ? 1 : unit < 0x800 ? 2 : unit >= 0xd800 && unit <= 0xdfff ? 2 : 3;
  }
  return bytes;
}

export interface RenderedNotification {
  /** The `notifications.id` the insert returned. */
  id: string;
  kind: NotificationKind;
  refType: NotificationRefType;
  refId: string;
  title: string;
  body: string | null;
  url: string;
  actions: readonly { action: NotificationAction; title: string }[];
}

export interface PushPayload {
  v: 1;
  id: string;
  kind: NotificationKind;
  refType: NotificationRefType;
  refId: string;
  title: string;
  body: string | null;
  url: string;
  /** Replaces an earlier notification about the same thing on the device. */
  tag: string;
  actions: { action: NotificationAction; title: string }[];
}

/** The JSON the service worker receives. */
export function buildPushPayload(notification: RenderedNotification): string {
  const payload: PushPayload = {
    v: 1,
    id: notification.id,
    kind: notification.kind,
    refType: notification.refType,
    refId: notification.refId,
    title: fitText(notification.title, TITLE_MAX),
    body: notification.body === null ? null : fitText(notification.body, BODY_MAX),
    url: isSameOriginPath(notification.url) ? notification.url : FALLBACK_URL,
    tag: `${notification.kind}:${notification.refId}`,
    actions: notification.actions.map((item) => ({
      action: item.action,
      title: fitText(item.title, 40),
    })),
  };
  let json = JSON.stringify(payload);
  if (utf8Length(json) > MAX_PAYLOAD_BYTES) json = JSON.stringify({ ...payload, body: null });
  return json;
}

/** Web Push TTL in seconds (at least a minute) and urgency for a planned notification. */
export function pushOptions(
  draft: { expiresAt: Date; urgency: 'high' | 'normal' },
  now: Date,
): { TTL: number; urgency: 'high' | 'normal' } {
  const seconds = Math.floor((draft.expiresAt.getTime() - now.getTime()) / 1000);
  return { TTL: Math.max(60, seconds), urgency: draft.urgency };
}
