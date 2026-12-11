import { describe, expect, it } from 'vitest';
import { safeNextPath } from './safe-next';

describe('4.3 safe next after sign-in (no open redirects)', () => {
  it.each([
    ['/app', '/app'],
    ['/app/classes?tab=all#top', '/app/classes?tab=all#top'],
    ['/app/groups/join?code=AB12CD', '/app/groups/join?code=AB12CD'],
    ['/app/../console', '/console'],
  ])('4.3 keeps the same-site path %s', (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });

  it.each([
    ['//evil.example'],
    ['/\\evil.example'],
    ['\\\\evil.example'],
    ['https://evil.example/app'],
    ['http:/evil.example'],
    ['javascript:alert(1)'],
    ['evil.example/app'],
    ['/%2F%2Fevil.example'],
    ['%2F%2Fevil.example'],
    ['/%5Cevil.example'],
    ['/%2f/evil.example'],
    ['/app\n/evil'],
    ['/app%0d%0aLocation:%20https://evil.example'],
    ['/%E0%A4%A'],
    ['/.//evil.example'],
    ['/app/..//evil.example'],
    ['/%2e//evil.example'],
    ['/app/%2e%2e//evil.example/x'],
    [''],
    [null],
    [undefined],
  ])('4.3 ignores %j', (input) => {
    expect(safeNextPath(input)).toBeNull();
  });

  it('4.3 ignores very long values', () => {
    expect(safeNextPath(`/app?${'a'.repeat(2100)}`)).toBeNull();
  });
});
