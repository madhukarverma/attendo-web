import { describe, expect, it } from 'vitest';
import messages from '../../messages/en.json';
import { errorBody, errorResponse, type SystemErrorCode } from './errors';

const codes = Object.keys(messages.errors) as SystemErrorCode[];

describe('SEC-S-025 error bodies', () => {
  it('SEC-S-025 every SYS code has its catalogue message (spec 17)', () => {
    expect(codes).toEqual(['SYS-429', 'SYS-500', 'SYS-503', 'SYS-900']);
    expect(errorBody('SYS-900')).toEqual({
      error: { code: 'SYS-900', message: 'Something unexpected happened.' },
    });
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
