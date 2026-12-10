import { describe, expect, it } from 'vitest';
import { feedLinks, tokenFromFeedFile } from './links';

const token = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_AbCdE';

describe('CAL-F-010 calendar link', () => {
  it('CAL-F-010 reads the token from "<token>.ics" and rejects anything else', () => {
    expect(token).toHaveLength(43);
    expect(tokenFromFeedFile(`${token}.ics`)).toBe(token);
    expect(tokenFromFeedFile(token)).toBeNull();
    expect(tokenFromFeedFile(`${token}.ical`)).toBeNull();
    expect(tokenFromFeedFile(`${token.slice(1)}.ics`)).toBeNull();
    expect(tokenFromFeedFile(`${token.slice(1)}=.ics`)).toBeNull();
    expect(tokenFromFeedFile('../../etc/passwd.ics')).toBeNull();
  });

  it('CAL-F-010 builds the copy, Google Calendar and webcal links', () => {
    expect(feedLinks('https://attendo.vercel.app/', token)).toEqual({
      https: `https://attendo.vercel.app/api/ical/${token}.ics`,
      webcal: `webcal://attendo.vercel.app/api/ical/${token}.ics`,
      google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(
        `webcal://attendo.vercel.app/api/ical/${token}.ics`,
      )}`,
    });
    expect(feedLinks('http://localhost:3000', token).https).toBe(
      `http://localhost:3000/api/ical/${token}.ics`,
    );
  });

  it('CAL-F-010 refuses a site address that is not an http or https origin', () => {
    expect(() => feedLinks('ftp://attendo.example', token)).toThrow(RangeError);
    expect(() => feedLinks('https://attendo.example/path', token)).toThrow(RangeError);
    expect(() => feedLinks('attendo.example', token)).toThrow(RangeError);
  });
});
