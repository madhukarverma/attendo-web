import { describe, expect, it } from 'vitest';
import { clientIp, siteOrigin } from './request-info';

describe('SEC-S-018 the request facts the auth actions use', () => {
  it('SEC-S-018 the IP address is x-real-ip, else the first x-forwarded-for entry', () => {
    expect(clientIp(new Headers({ 'x-real-ip': ' 203.0.113.7 ' }))).toBe('203.0.113.7');
    expect(clientIp(new Headers({ 'x-forwarded-for': '198.51.100.2, 10.0.0.1' }))).toBe(
      '198.51.100.2',
    );
    expect(clientIp(new Headers({ 'x-forwarded-for': ' ' }))).toBeNull();
    expect(clientIp(new Headers())).toBeNull();
  });

  it('SEC-S-018 the origin is NEXT_PUBLIC_SITE_URL, else the request host', () => {
    const headers = new Headers({ host: 'attendo-web-lovat.vercel.app' });
    expect(siteOrigin(headers, 'https://attendo.example/some/path')).toBe(
      'https://attendo.example',
    );
    expect(siteOrigin(headers, undefined)).toBe('https://attendo-web-lovat.vercel.app');
    expect(siteOrigin(new Headers({ 'x-forwarded-host': 'preview.example', host: 'x' }), '')).toBe(
      'https://preview.example',
    );
    expect(siteOrigin(new Headers({ host: 'localhost:3100' }), undefined)).toBe(
      'http://localhost:3100',
    );
    expect(siteOrigin(new Headers(), undefined)).toBe('http://localhost:3000');
  });
});
