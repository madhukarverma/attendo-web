import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import messages from '../../messages/en.json';
import { ERROR_CODES, errorBody, errorResponse, isErrorCode, type SystemErrorCode } from './errors';

const codes = Object.keys(messages.errors).filter((code) =>
  code.startsWith('SYS-'),
) as SystemErrorCode[];

describe('SEC-S-025 error bodies', () => {
  it('SEC-S-025 every SYS code has its catalogue message (spec 17)', () => {
    expect(codes).toEqual(['SYS-429', 'SYS-500', 'SYS-503', 'SYS-900']);
    expect(errorBody('SYS-900')).toEqual({
      error: { code: 'SYS-900', message: 'Something unexpected happened.' },
    });
  });

  it('AUTH-F-008 every AUTH code of spec 17 has its message', () => {
    const auth = Object.keys(messages.errors).filter((code) => code.startsWith('AUTH-'));
    expect(auth).toEqual([
      'AUTH-101',
      'AUTH-102',
      'AUTH-103',
      'AUTH-104',
      'AUTH-105',
      'AUTH-106',
      'AUTH-107',
      'AUTH-108',
      'AUTH-109',
    ]);
    expect(messages.errors['AUTH-109']).toContain('{date}');
  });

  it('SEC-S-025 a body holds only the code and the generic message', () => {
    for (const code of codes) {
      const body = errorBody(code);
      expect(Object.keys(body)).toEqual(['error']);
      expect(Object.keys(body.error)).toEqual(['code', 'message']);
      expect(JSON.stringify(body)).not.toMatch(/stack|Error:|\bat \S+:\d+/);
    }
  });

  it('SEC-S-025 a response is JSON, never cached, with the given status', async () => {
    const response = errorResponse('SYS-500', 500);
    expect(response.status).toBe(500);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(await response.json()).toEqual(errorBody('SYS-500'));
  });
});

describe('17 the codes in use', () => {
  it('17 lists every code of en.json, in its order, and knows no other', () => {
    expect(ERROR_CODES).toEqual(Object.keys(messages.errors));
    expect(isErrorCode('SYNC-204')).toBe(true);
    expect(isErrorCode('ATT-999')).toBe(false);
    expect(isErrorCode('toString')).toBe(false);
  });
});

describe('17 the codes in use', () => {
  it('17 docs/error-codes.md lists exactly the codes with a message, each with its help text', () => {
    // Vitest runs in apps/web; the list is in the root's docs.
    const doc = readFileSync(
      path.join(process.cwd(), '..', '..', 'docs', 'error-codes.md'),
      'utf8',
    );
    const listed = [...doc.matchAll(/^\| ([A-Z]+-\d{3}) \|/gmu)].map(([, code]) => code);
    expect(listed).toEqual(ERROR_CODES);
    expect(Object.keys(messages.publicSite.helpError.codes)).toEqual(ERROR_CODES);
  });
});
