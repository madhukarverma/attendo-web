import { describe, expect, it } from 'vitest';
import { consoleGate, STAFF_IDLE_LIMIT_MS } from './console-gate';

const now = new Date('2026-09-15T03:30:00Z');
const gate = (overrides: Partial<Parameters<typeof consoleGate>[0]>) =>
  consoleGate({
    roles: ['moderator'],
    currentLevel: 'aal2',
    nextLevel: 'aal2',
    lastActiveAt: '2026-09-15T03:00:00Z',
    now,
    ...overrides,
  });

describe('console gate', () => {
  it('SEC-S-005 without a platform role the console is not there', () => {
    expect(gate({ roles: [] })).toBe('no_access');
  });

  it('SEC-S-006 staff without a TOTP factor must enrol one', () => {
    expect(gate({ currentLevel: 'aal1', nextLevel: 'aal1' })).toBe('enrol_mfa');
    expect(gate({ currentLevel: null, nextLevel: null })).toBe('enrol_mfa');
  });

  it('CON-952 staff with a factor confirm it before the console opens', () => {
    expect(gate({ currentLevel: 'aal1', nextLevel: 'aal2' })).toBe('verify_mfa');
  });

  it('SEC-S-006 staff at aal2 get in', () => {
    expect(gate({})).toBe('ok');
  });

  it('SEC-S-006 staff sessions expire after 12 hours without activity', () => {
    expect(STAFF_IDLE_LIMIT_MS).toBe(43_200_000);
    expect(gate({ lastActiveAt: '2026-09-14T15:30:00Z' })).toBe('ok');
    expect(gate({ lastActiveAt: '2026-09-14T15:29:59Z' })).toBe('session_expired');
  });
});
