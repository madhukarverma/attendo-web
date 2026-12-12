import type { ErrorEvent } from '@sentry/nextjs';
import { describe, expect, it } from 'vitest';
import {
  redactEmails,
  redactText,
  scrubBreadcrumb,
  scrubEvent,
  scrubSpan,
  stripQuery,
  type StreamedSpan,
} from './scrub';

const email = 'student.name+tag@nitt.edu';

/** An event carrying every kind of personal data the scrubber must remove. */
function leakyEvent(): ErrorEvent {
  return {
    type: undefined,
    message: `Could not save for ${email}`,
    logentry: { message: `user ${email} failed` },
    request: {
      url: `https://attendo.app/app/classes?token=abc&email=${email}#frag`,
      method: 'POST',
      data: { password: 'hunter2', email },
      cookies: { 'sb-access-token': 'jwt' },
      headers: { cookie: 'a=b', authorization: 'Bearer x', 'user-agent': 'UA' },
      query_string: 'token=abc',
      env: { REMOTE_ADDR: '10.0.0.1' },
    },
    user: { id: 'a1b2c3d4e5f60718', email, ip_address: '203.0.113.9', username: 'student' },
    exception: { values: [{ type: 'Error', value: `No profile for ${email}` }, { type: 'X' }] },
    breadcrumbs: [
      { category: 'fetch', data: { url: '/rest/v1/profiles?id=eq.1', method: 'GET' } },
      { category: 'navigation', data: { from: '/app?x=1', to: '/app/stats#top' } },
      { category: 'console', message: `logged ${email}`, data: { note: `to ${email}`, n: 3 } },
    ],
    transaction: '/app/classes?id=1',
    extra: { body: { email } },
    tags: { code: 'SYS-900' },
  };
}

describe('SEC-S-024 Sentry scrubber', () => {
  it('SEC-S-024 replaces email addresses and nothing else', () => {
    expect(redactEmails(`mail ${email} or a@b.co, not @handle or name@host`)).toBe(
      'mail [email] or [email], not @handle or name@host',
    );
  });

  it('SEC-S-024 replaces UUIDs, such as a device database named for the user, with [id]', () => {
    const userId = '0194F3A2-7c1e-7d3b-9a4f-2b6c8d0e1f23';
    expect(redactText(`OpenFailedError: attendo-sync-${userId} for ${email}`)).toBe(
      'OpenFailedError: attendo-sync-[id] for [email]',
    );
    const out = scrubEvent({
      type: undefined,
      exception: { values: [{ type: 'Error', value: `No database attendo-sync-${userId}` }] },
      transaction: `/app/friends/${userId}`,
    });
    expect(out.exception.values[0]?.value).toBe('No database attendo-sync-[id]');
    expect(out.transaction).toBe('/app/friends/[id]');
    // The hashed ID on the event's user is not a UUID and stays.
    expect(redactText('a1b2c3d4e5f60718')).toBe('a1b2c3d4e5f60718');
  });

  it('SEC-S-024 cuts query strings and fragments from URLs', () => {
    expect(stripQuery('https://x.test/a?b=1#c')).toBe('https://x.test/a');
    expect(stripQuery('/app#top')).toBe('/app');
    expect(stripQuery('/app')).toBe('/app');
  });

  it('SEC-S-024 drops request bodies, cookies, headers, query strings and the IP', () => {
    const out = scrubEvent(leakyEvent());
    expect(out.request).toEqual({ url: 'https://attendo.app/app/classes', method: 'POST' });
    expect(out.user).toEqual({ id: 'a1b2c3d4e5f60718' });
    expect(out.extra).toBeUndefined();
  });

  it('SEC-S-024 removes emails from messages, exceptions and breadcrumbs', () => {
    const out = scrubEvent(leakyEvent());
    expect(out.message).toBe('Could not save for [email]');
    expect(out.logentry?.message).toBe('user [email] failed');
    expect(out.exception?.values).toEqual([
      { type: 'Error', value: 'No profile for [email]' },
      { type: 'X' },
    ]);
    expect(out.breadcrumbs).toEqual([
      { category: 'fetch', data: { url: '/rest/v1/profiles', method: 'GET' } },
      { category: 'navigation', data: { from: '/app', to: '/app/stats' } },
      { category: 'console', message: 'logged [email]', data: { note: 'to [email]', n: 3 } },
    ]);
    expect(out.transaction).toBe('/app/classes');
  });

  it('SEC-S-024 leaves no trace of the personal data anywhere in the event', () => {
    const text = JSON.stringify(scrubEvent(leakyEvent()));
    for (const secret of [
      email,
      'hunter2',
      'jwt',
      'Bearer',
      'token=abc',
      '203.0.113.9',
      'student"',
    ])
      expect(text).not.toContain(secret);
    expect(text).toContain('SYS-900');
  });

  it('SEC-S-024 keeps an event without personal data as it is, and never drops one', () => {
    const plain: ErrorEvent = { type: undefined, message: 'Timeout', tags: { code: 'SYS-503' } };
    expect(scrubEvent(plain)).toEqual(plain);
    expect(scrubEvent({ type: undefined, user: { email } }).user).toEqual({});
  });

  it('SEC-S-024 scrubs a breadcrumb on its own (beforeBreadcrumb)', () => {
    expect(scrubBreadcrumb({ category: 'xhr', data: { url: '/x?q=1' } })).toEqual({
      category: 'xhr',
      data: { url: '/x' },
    });
    expect(scrubBreadcrumb({ category: 'ui.click' })).toEqual({ category: 'ui.click' });
  });

  it('SEC-S-024 scrubs a trace span: no query strings, headers, user details or client address', () => {
    const span: StreamedSpan = {
      trace_id: 't',
      span_id: 's',
      name: `GET /app/classes?email=${email}`,
      start_timestamp: 1,
      status: 'ok',
      is_segment: true,
      attributes: {
        'url.full': `https://attendo.app/app?token=abc`,
        'url.query': 'token=abc',
        'http.route': '/app/classes',
        'http.request.header.cookie': 'a=b',
        'user.email': email,
        'user.id': 'a1b2c3d4e5f60718',
        'client.address': '203.0.113.9',
        'db.statement': `lookup for ${email}`,
        'http.response.status_code': 200,
        'sentry.op': { value: 'http.server', type: 'string' },
      },
    };
    const out = scrubSpan(span);
    expect(out.name).toBe('GET /app/classes');
    expect(out.attributes).toEqual({
      'url.full': 'https://attendo.app/app',
      'http.route': '/app/classes',
      'user.id': 'a1b2c3d4e5f60718',
      'db.statement': 'lookup for [email]',
      'http.response.status_code': 200,
      'sentry.op': { value: 'http.server', type: 'string' },
    });
  });

  it('SEC-S-024 scrubs nested breadcrumb data and drops logged console arguments', () => {
    const out = scrubBreadcrumb({
      category: 'console',
      level: 'error',
      message: `Error: No profile for ${email}`,
      data: {
        arguments: [{ message: `No profile for ${email}`, stack: 'Error: ...' }],
        logger: 'console',
        nested: { list: [`to ${email}`, { url: '/a?b=1' }], 'url.query': 'b=1', n: 1 },
      },
    });
    expect(out).toEqual({
      category: 'console',
      level: 'error',
      message: 'Error: No profile for [email]',
      data: { logger: 'console', nested: { list: ['to [email]', { url: '/a' }], n: 1 } },
    });
  });

  it('SEC-S-024 redacts URL-encoded addresses and drops a breadcrumb URL query', () => {
    expect(redactEmails('/u/student%40nitt.edu/x')).toBe('/u/[email]/x');
    expect(
      scrubBreadcrumb({ category: 'fetch', data: { 'url.query': '?a=1', 'url.fragment': '#x' } }),
    ).toEqual({ category: 'fetch', data: {} });
  });
});
