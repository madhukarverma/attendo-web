import { describe, expect, test } from 'vitest';
import {
  BODY_MAX,
  MAX_PAYLOAD_BYTES,
  TITLE_MAX,
  buildPushPayload,
  fitText,
  isSameOriginPath,
  pushOptions,
  type RenderedNotification,
} from './payload';

function rendered(overrides: Partial<RenderedNotification> = {}): RenderedNotification {
  return {
    id: 'n-1',
    kind: 'reminder',
    refType: 'reminder',
    refId: 'rem-1',
    title: 'Submit the DBMS assignment',
    body: 'Due today',
    url: '/app/tasks?tab=reminders',
    actions: [{ action: 'mark-done', title: 'Mark done' }],
    ...overrides,
  };
}

describe('Web Push payload (NTF-F-004, NTF-F-007)', () => {
  test('NTF-F-007 carries the URL, tag and "Mark done" action the service worker needs', () => {
    expect(JSON.parse(buildPushPayload(rendered()))).toEqual({
      v: 1,
      id: 'n-1',
      kind: 'reminder',
      refType: 'reminder',
      refId: 'rem-1',
      title: 'Submit the DBMS assignment',
      body: 'Due today',
      url: '/app/tasks?tab=reminders',
      tag: 'reminder:rem-1',
      actions: [{ action: 'mark-done', title: 'Mark done' }],
    });
  });

  test('6.5 the title is cut to 80 and the body to 200 characters', () => {
    const payload = JSON.parse(
      buildPushPayload(rendered({ title: 'a'.repeat(120), body: 'b'.repeat(300) })),
    ) as { title: string; body: string };
    expect(Array.from(payload.title)).toHaveLength(TITLE_MAX);
    expect(payload.title.endsWith('…')).toBe(true);
    expect(Array.from(payload.body)).toHaveLength(BODY_MAX);
  });

  test('NTF-F-007 only same-origin paths are sent; anything else opens the centre', () => {
    for (const url of [
      'https://evil.example/',
      '//evil.example',
      '/\\evil.example',
      'app',
      '/a b',
    ]) {
      const payload = JSON.parse(buildPushPayload(rendered({ url }))) as { url: string };
      expect(payload.url).toBe('/app/notifications');
    }
    expect(isSameOriginPath('/app/groups/g1')).toBe(true);
    expect(isSameOriginPath('/')).toBe(true);
  });

  test('NTF-F-004 a payload over the size limit drops its body', () => {
    const small = buildPushPayload(rendered({ refId: 'x'.repeat(1300) }));
    expect((JSON.parse(small) as { body: string | null }).body).toBe('Due today');
    const large = buildPushPayload(rendered({ refId: 'x'.repeat(1300), body: 'y'.repeat(200) }));
    expect(large.length).toBeLessThanOrEqual(MAX_PAYLOAD_BYTES);
    expect((JSON.parse(large) as { body: string | null }).body).toBeNull();
  });

  test('NTF-F-004 the limit counts UTF-8 bytes, not characters', () => {
    // About 2,750 UTF-16 units but over 3,000 bytes: four bytes per emoji.
    const payload = buildPushPayload(
      rendered({
        refId: 'x'.repeat(1000),
        title: '\u{1F4DA}'.repeat(80),
        body: '\u{1F4DA}'.repeat(200),
      }),
    );
    expect(payload.length).toBeLessThan(MAX_PAYLOAD_BYTES);
    expect((JSON.parse(payload) as { body: string | null }).body).toBeNull();
  });

  test('NTF-F-004 two- and three-byte characters are counted too', () => {
    const accents = buildPushPayload(
      rendered({ refId: 'x'.repeat(1200), body: '\u00e9'.repeat(200) }),
    );
    expect((JSON.parse(accents) as { body: string | null }).body).toBeNull();
    const rupees = buildPushPayload(
      rendered({ refId: 'x'.repeat(1100), body: '\u20b9'.repeat(200) }),
    );
    expect((JSON.parse(rupees) as { body: string | null }).body).toBeNull();
    const short = buildPushPayload(rendered({ body: '\u20b9 500 fine' }));
    expect((JSON.parse(short) as { body: string | null }).body).toBe('\u20b9 500 fine');
  });

  test('NTF-F-003 a notification without a body sends null', () => {
    expect(
      (JSON.parse(buildPushPayload(rendered({ body: null }))) as { body: null }).body,
    ).toBeNull();
  });

  test('fitText never splits a character and trims spaces', () => {
    expect(fitText('  Hello  ', 80)).toBe('Hello');
    expect(fitText('\u{1F4DA}'.repeat(5), 3)).toBe('\u{1F4DA}\u{1F4DA}…');
    expect(fitText('ab cd', 4)).toBe('ab…');
  });

  test('plan clarification k sets TTL from the expiry, at least a minute', () => {
    const now = new Date('2026-09-15T03:30:00Z');
    const inTenMinutes = new Date(now.getTime() + 600_000);
    expect(pushOptions({ expiresAt: inTenMinutes, urgency: 'high' }, now)).toEqual({
      TTL: 600,
      urgency: 'high',
    });
    expect(pushOptions({ expiresAt: now, urgency: 'normal' }, now)).toEqual({
      TTL: 60,
      urgency: 'normal',
    });
  });
});
